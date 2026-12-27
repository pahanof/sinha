export const WORLD_SIZE = 3200;
export const HALF_WORLD = WORLD_SIZE / 2;

export interface RegionDef {
  id: string;
  name: string;
  sub: string;
  x: number;
  z: number;
  radius: number;
  color: string;
}

export const REGIONS: RegionDef[] = [
  {
    id: 'rangama',
    name: 'රන්ගම සහ මහවැව් තැන්න',
    sub: 'සශ්‍රීක කුඹුරු යාය, මහ වැව සහ කම්මල් ගම්මානය',
    x: 0,
    z: 30,
    radius: 290,
    color: '#7ef29d',
  },
  {
    id: 'angam',
    name: 'වන්නියලා වන අරණ සහ අංගම් මඩුව',
    sub: 'රහස් සටන් පිටිය සහ දඩයක්කාර අට්ටාල',
    x: -520,
    z: 210,
    radius: 250,
    color: '#f4c542',
  },
  {
    id: 'vihara',
    name: 'මේඝගිරි ලෙන් විහාරය සහ දිය ඇල්ල',
    sub: 'මහා දාගැබ, බෝ මළුව සහ සීතල දිය ඇල්ල',
    x: -760,
    z: -520,
    radius: 260,
    color: '#ffe8a3',
  },
  {
    id: 'sinhagiri',
    name: 'සිංහගිරි පර්වත බලකොටුව',
    sub: 'සිංහ පාද දොරටුව, බිතුසිතුවම් ලෙන සහ රාජකීය ගිරි මුදුන',
    x: 0,
    z: -860,
    radius: 280,
    color: '#ffa95e',
  },
  {
    id: 'thovil',
    name: 'යක්දෙස්සා තොවිල් පිටිය',
    sub: 'රාත්‍රී ගිනි පන්දම් සහ ගැට බෙර ශාන්තිකර්ම භූමිය',
    x: -520,
    z: 820,
    radius: 230,
    color: '#ff6e59',
  },
  {
    id: 'ratna',
    name: 'රත්න නිම්නය සහ දෙමෝදර දුර්ග පාලම',
    sub: 'මැණික් පතල්, ගංගා දුර්ගය සහ වෙළඳ පොළ',
    x: 660,
    z: 560,
    radius: 280,
    color: '#5ecad1',
  },
  {
    id: 'kalukotuwa',
    name: 'කළුකොටුව බලකොටුව සහ ඇත් ගාල',
    sub: 'යකඩ නැව් සේනාංකයේ ප්‍රධාන බලකොටුව සහ දැව කඳවුර',
    x: 840,
    z: -640,
    radius: 310,
    color: '#e84838',
  },
];

export const ROAD_SEGMENTS: Array<Array<[number, number]>> = [
  [[0, 30], [-180, 90], [-360, 160], [-520, 210]],
  [[-520, 210], [-540, 520], [-520, 820]],
  [[0, 30], [-260, -160], [-540, -340], [-760, -520]],
  [[0, 30], [10, -280], [-20, -560], [0, -720]],
  [[0, 30], [220, 190], [440, 380], [660, 560]],
  [[0, 30], [280, -180], [560, -400], [740, -560]],
  [[-760, -520], [-390, -700], [0, -720]],
  [[660, 560], [760, 20], [780, -360], [740, -560]],
];

export interface NamedNPCDef {
  id: string;
  name: string;
  role: string;
  model: string;
  gender: 'male' | 'female';
  x: number;
  z: number;
  yaw: number;
  idleAct?: string;
  greetVoice: string;
  tint?: number;
}

export const NAMED_NPCS: NamedNPCDef[] = [
  {
    id: 'guru',
    name: 'දේවින්ද ආචාර්යතුමා',
    role: 'මහා අංගම් සටන් ගුරුතුමා',
    model: 'Male_Elder',
    gender: 'male',
    x: -512,
    z: 204,
    yaw: 1.2,
    idleAct: 'arms',
    greetVoice: 'm1_start',
    tint: 0xd9a441,
  },
  {
    id: 'smith',
    name: 'රන්හාමි කම්මල්කරු',
    role: 'රාජකීය අසිපත් කම්මල්කරු',
    model: 'Male_Potter',
    gender: 'male',
    x: 23,
    z: 15,
    yaw: -0.8,
    idleAct: 'chop',
    greetVoice: 'amb_smith_1',
    tint: 0xc86432,
  },
  {
    id: 'tikiri',
    name: 'ටිකිරි කුමාරි',
    role: 'රහස් සංදේශ සහ දුම්බර ශිල්පිනිය',
    model: 'Female_Weaver',
    gender: 'female',
    x: -21,
    z: 47,
    yaw: 0.5,
    greetVoice: 'amb_greet_f1',
    tint: 0xe6b84c,
  },
  {
    id: 'veda',
    name: 'වෙද මහත්තයා',
    role: 'ආයුර්වේද ප්‍රාණ ඔසු වෛද්‍ය',
    model: 'Male_Elder',
    gender: 'male',
    x: 41,
    z: 54,
    yaw: -1.4,
    greetVoice: 's1_start',
    tint: 0x8fd694,
  },
  {
    id: 'potter',
    name: 'කුඹල් මෑණියෝ',
    role: 'මහවැව් ගම්මාන භාරකාරිනිය',
    model: 'Female_Potter',
    gender: 'female',
    x: -112,
    z: 122,
    yaw: 0.9,
    greetVoice: 's7_start',
  },
  {
    id: 'tapper',
    name: 'සෝමේ මාමා',
    role: 'කිතුල් පැණි ශිල්පියා',
    model: 'Male_Farmer',
    gender: 'male',
    x: 132,
    z: -38,
    yaw: -0.5,
    greetVoice: 's5_start',
  },
  {
    id: 'bora',
    name: 'වන්නියලා බෝරා',
    role: 'වනචාරී දුනු ශිල්පී නායක',
    model: 'Male_Hunter',
    gender: 'male',
    x: -545,
    z: 185,
    yaw: 0.7,
    greetVoice: 'm3_start',
    tint: 0x99b85c,
  },
  {
    id: 'monk',
    name: 'සුමංගල නායක හිමි',
    role: 'මේඝගිරි ලෙන් විහාරාධිපති',
    model: 'Male_Monk',
    gender: 'male',
    x: -742,
    z: -498,
    yaw: 0.3,
    greetVoice: 'amb_monk_bless',
    tint: 0xe07a22,
  },
  {
    id: 'yak',
    name: 'යක්දෙස්සා ඇදුරා',
    role: 'රාත්‍රී ශාන්තිකර්ම ප්‍රධානී',
    model: 'Male_Chief',
    gender: 'male',
    x: -520,
    z: 808,
    yaw: 0.0,
    greetVoice: 's2_start',
    tint: 0xd93829,
  },
  {
    id: 'disawe',
    name: 'සෙනෙවිරත්න සෙනෙවි',
    role: 'සිංහගිරි ආරක්ෂක සේනාධිපති',
    model: 'Male_Chief',
    gender: 'male',
    x: 612,
    z: 522,
    yaw: -0.6,
    greetVoice: 'm4_done',
    tint: 0xf4c542,
  },
  {
    id: 'gem',
    name: 'රත්න මැණික් මුදලාලි',
    role: 'රත්න නිම්නයේ මැණික් ව්‍යාපාරික',
    model: 'Male_Weaver',
    gender: 'male',
    x: 695,
    z: 590,
    yaw: -2.1,
    greetVoice: 's6_start',
    tint: 0x5ecad1,
  },
  {
    id: 'mahout',
    name: 'ඇත්ගොව්වා කිරිබණ්ඩා',
    role: 'රාජකීය හස්ති පාලක',
    model: 'Male_Hunter',
    gender: 'male',
    x: 702,
    z: -486,
    yaw: 0.6,
    greetVoice: 'm10_start',
    tint: 0xc99a5b,
  },
];

export interface QuestStage {
  desc: string;
  targetX: number;
  targetZ: number;
  radius: number;
  kind: 'talk' | 'kill' | 'collect' | 'interact' | 'mount_tusker';
  npcId?: string;
  enemyGroup?: string;
  collectGroup?: string;
  needed?: number;
  voiceOnStart?: string;
  voiceOnDone?: string;
}

export interface QuestDef {
  id: string;
  isMain: boolean;
  title: string;
  giverName: string;
  summary: string;
  rewardGold: number;
  rewardSp: number;
  rewardKarma: number;
  unlockWeapon?: number;
  stages: QuestStage[];
}

export const QUESTS: QuestDef[] = [
  // ==================== 12 ORIGINAL MAIN STORY MISSIONS (THE SEVEN SEALS OF SINHAGIRI) ====================
  {
    id: 'M1',
    isMain: true,
    title: '1. අංගම් මඩුවේ අසිපත් දිවුරුම',
    giverName: 'දේවින්ද ආචාර්යතුමා',
    summary: 'වන්නියලා වනාන්තරයේ අංගම් මඩුවට ගොස් දේවින්ද ආචාර්යතුමා ඉදිරියේ පුහුණු සටන ජයගෙන සප්ත මුද්‍රා ආරක්ෂා කිරීමේ ගමන අරඹන්න.',
    rewardGold: 45,
    rewardSp: 1,
    rewardKarma: 6,
    stages: [
      { desc: 'වනාන්තරයේ අංගම් මඩුවේ දේවින්ද ආචාර්යතුමා හමුවන්න [E]', targetX: -512, targetZ: 204, radius: 6, kind: 'talk', npcId: 'guru', voiceOnStart: 'm1_start' },
      { desc: 'අංගම් මඩුවේ පුහුණු ශිල්පීන් දෙදෙනා සමඟ සටන් කර ජයගන්න', targetX: -525, targetZ: 220, radius: 35, kind: 'kill', enemyGroup: 'm1_spar', needed: 2, voiceOnDone: 'm1_done' },
    ],
  },
  {
    id: 'M2',
    isMain: true,
    title: '2. පැරණි වානේ සහ ධාන්‍ය කරත්තය',
    giverName: 'රන්හාමි කම්මල්කරු',
    summary: 'කම්පැනි සෙබළුන් විසින් පැහැරගත් රන්ගම ධාන්‍ය කරත්තය සහ පැරණි වානේ පෙට්ටිය මුදාගෙන සිංහගිරි අසිපත පණගන්වන්න.',
    rewardGold: 65,
    rewardSp: 1,
    rewardKarma: 10,
    stages: [
      { desc: 'රන්ගම කම්මලේ රන්හාමි කම්මල්කරු හමුවන්න [E]', targetX: 23, targetZ: 15, radius: 6, kind: 'talk', npcId: 'smith', voiceOnStart: 'm2_start' },
      { desc: 'නැගෙනහිර මාර්ගයේ කරත්තය අල්ලාගත් කම්පැනි මුර සෙබළුන් පරදවන්න', targetX: 210, targetZ: 175, radius: 40, kind: 'kill', enemyGroup: 'm2_cart_guards', needed: 3 },
      { desc: 'ධාන්‍ය කරත්තය සහ වානේ පෙට්ටිය මුදාගන්න [E]', targetX: 215, targetZ: 178, radius: 8, kind: 'interact', collectGroup: 'm2_grain_cart', needed: 1, voiceOnDone: 'm2_done' },
    ],
  },
  {
    id: 'M3',
    isMain: true,
    title: '3. වන්නියලාගේ ගිනි දුන්න',
    giverName: 'වන්නියලා බෝරා',
    summary: 'වන්නියලා බෝරා සමඟ එක්වී වනාන්තරයේ රහසිගතව කඳවුරු බැඳ සිටින විදේශීය ඔත්තුකරුවන් පලවා හැර වන්නි දුන්න ලබාගන්න.',
    rewardGold: 80,
    rewardSp: 1,
    rewardKarma: 8,
    unlockWeapon: 1,
    stages: [
      { desc: 'වන්නියලා වන අරණේ බෝරා හමුවන්න [E]', targetX: -545, targetZ: 185, radius: 6, kind: 'talk', npcId: 'bora', voiceOnStart: 'm3_start' },
      { desc: 'වනාන්තර ඔත්තු කඳවුරේ සතුරු සෙබළුන් 4 දෙනා පරාජය කරන්න', targetX: -650, targetZ: -110, radius: 45, kind: 'kill', enemyGroup: 'm3_poachers', needed: 4, voiceOnDone: 'm3_done' },
    ],
  },
  {
    id: 'M4',
    isMain: true,
    title: '4. ලෝඩ් වෑන්ස්ගේ රහස් සිතියම',
    giverName: 'ටිකිරි කුමාරි',
    summary: 'ටිකිරි කුමාරි විසින් දුම්බර රෙදි පටියක සටහන් කළ සතුරු නැව් සේනාවේ රහස් සිතියම දෙමෝදර දුර්ගයේ සෙනෙවිරත්න සෙනෙවි වෙත ගෙන යන්න.',
    rewardGold: 75,
    rewardSp: 1,
    rewardKarma: 8,
    stages: [
      { desc: 'රන්ගම වියමන් මඩුවේ ටිකිරි කුමාරි හමුවන්න [E]', targetX: -21, targetZ: 47, radius: 6, kind: 'talk', npcId: 'tikiri', voiceOnStart: 'm4_start' },
      { desc: 'දුර්ග පාලම අසල සෙනෙවිරත්න සෙනෙවි වෙත රහස් සිතියම භාර දෙන්න [E]', targetX: 612, targetZ: 522, radius: 6, kind: 'talk', npcId: 'disawe', voiceOnDone: 'm4_done' },
    ],
  },
  {
    id: 'M5',
    isMain: true,
    title: '5. දෙමෝදර දුර්ගයේ වෙඩි බෙහෙත් වැටලීම',
    giverName: 'සෙනෙවිරත්න සෙනෙවි',
    summary: 'දෙමෝදර දුර්ග පාලමේ සතුරු මුරකාවල බිඳ වෙඩි බෙහෙත් පෙට්ටි තුන විනාශ කර කොටා තුවක්කුව අත්පත් කරගන්න.',
    rewardGold: 110,
    rewardSp: 1,
    rewardKarma: 6,
    unlockWeapon: 2,
    stages: [
      { desc: 'දුර්ග පාලමේ රතු කබා මුරකරුවන් 4 දෙනා පරාජය කරන්න', targetX: 655, targetZ: 555, radius: 45, kind: 'kill', enemyGroup: 'm5_bridge_guards', needed: 4, voiceOnStart: 'm5_start' },
      { desc: 'සතුරු වෙඩි බෙහෙත් පෙට්ටි 3 පුපුරුවා විනාශ කරන්න [E]', targetX: 665, targetZ: 562, radius: 35, kind: 'collect', collectGroup: 'm5_powder', needed: 3, voiceOnDone: 'm5_done' },
    ],
  },
  {
    id: 'M6',
    isMain: true,
    title: '6. සිංහගිරි ගිරි මුදුනේ පළමු මුද්‍රාව',
    giverName: 'සුමංගල නායක හිමි',
    summary: 'සිංහ පාද දොරටුව පසුකර සිංහගිරි පර්වත බලකොටුව තරණය කර බිතුසිතුවම් ලෙනෙන් පළමු රාජකීය සිංහ මුද්‍රාව ලබාගන්න.',
    rewardGold: 135,
    rewardSp: 1,
    rewardKarma: 14,
    stages: [
      { desc: 'මේඝගිරි ලෙන් විහාරයේ සුමංගල නායක හිමි හමුවන්න [E]', targetX: -742, targetZ: -498, radius: 6, kind: 'talk', npcId: 'monk', voiceOnStart: 'm6_start' },
      { desc: 'සිංහගිරි පාමුල සතුරු ගවේෂක සෙබළුන් තිදෙනා පරදවන්න', targetX: 0, targetZ: -735, radius: 45, kind: 'kill', enemyGroup: 'm6_rock_guards', needed: 3 },
      { desc: 'සිංහගිරි පර්වත මුදුනට නැග පළමු රාජකීය සිංහ මුද්‍රාව ලබාගන්න [E]', targetX: 0, targetZ: -860, radius: 12, kind: 'collect', collectGroup: 'm6_royal_seal', needed: 1, voiceOnDone: 'm6_done' },
    ],
  },
  {
    id: 'M7',
    isMain: true,
    title: '7. මහ වැවේ ගිලුණු ජල මුද්‍රාව',
    giverName: 'සුමංගල නායක හිමි',
    summary: 'මහ වැවේ පුරාණ ගල් බිසෝකොටුව අසල සඟවා ඇති දෙවැනි ජල මුද්‍රාව සතුරු සෙබළුන්ගෙන් රැකගන්න.',
    rewardGold: 125,
    rewardSp: 1,
    rewardKarma: 12,
    stages: [
      { desc: 'මහ වැව් ඉවුරේ සතුරු සෙවුම් කණ්ඩායම පරාජය කරන්න', targetX: -165, targetZ: 170, radius: 45, kind: 'kill', enemyGroup: 'm7_wewa_guards', needed: 3, voiceOnStart: 'm7_start' },
      { desc: 'පුරාණ සොරොව් කුළුණ අසලින් ජල මුද්‍රාව ලබාගන්න [E]', targetX: -172, targetZ: 176, radius: 12, kind: 'collect', collectGroup: 'm7_water_seal', needed: 1, voiceOnDone: 'm7_done' },
    ],
  },
  {
    id: 'M8',
    isMain: true,
    title: '8. මේඝගිරි කඳුකර සංඥා කුළුණු',
    giverName: 'වන්නියලා බෝරා',
    summary: 'සතුරු නැව්වලට පණිවිඩ යවන උතුරු කඳුකර සංඥා ගිනි මැල 3 නිවා දමා සතුරු සන්නිවේදනය බිඳ දමන්න.',
    rewardGold: 130,
    rewardSp: 1,
    rewardKarma: 10,
    stages: [
      { desc: 'උතුරු කඳු වැටියේ සතුරු සංඥා ගිනි කුළුණු 3 නිවා දමන්න [E]', targetX: -370, targetZ: -690, radius: 85, kind: 'collect', collectGroup: 'm8_beacons', needed: 3, voiceOnStart: 'm8_start', voiceOnDone: 'm8_done' },
    ],
  },
  {
    id: 'M9',
    isMain: true,
    title: '9. කැප්ටන් බ්ලැක්වුඩ්ගේ වැටලීම',
    giverName: 'ටිකිරි කුමාරි',
    summary: 'රත්න නිම්නය ආක්‍රමණය කළ ක්‍රිම්සන් කම්පැනියේ කැප්ටන් බ්ලැක්වුඩ් සහ ඔහුගේ තුවක්කුකරුවන් පරාජය කරන්න.',
    rewardGold: 165,
    rewardSp: 2,
    rewardKarma: 14,
    stages: [
      { desc: 'රත්න නිම්නයේදී Captain Blackwood සහ ආරක්ෂකයින් පරාජය කරන්න', targetX: 590, targetZ: 605, radius: 50, kind: 'kill', enemyGroup: 'm9_blackwood', needed: 3, voiceOnStart: 'm9_start', voiceOnDone: 'm9_done' },
    ],
  },
  {
    id: 'M10',
    isMain: true,
    title: '10. කණ්ඩුල රාජකීය හස්තියා මුදාගැනීම',
    giverName: 'ඇත්ගොව්වා කිරිබණ්ඩා',
    summary: 'කළුකොටුව දකුණු දැව කඳවුරේ සිරකර සිටින කණ්ඩුල රාජකීය ඇතාව මුදාගෙන ඇතු පිටට නැගෙන්න.',
    rewardGold: 170,
    rewardSp: 2,
    rewardKarma: 16,
    stages: [
      { desc: 'ඇත් ගාල අසල කිරිබණ්ඩා හමුවන්න [E]', targetX: 702, targetZ: -486, radius: 6, kind: 'talk', npcId: 'mahout', voiceOnStart: 'm10_start' },
      { desc: 'දැව කඳවුරේ මුර සෙබළුන් තිදෙනා පරාජය කරන්න', targetX: 735, targetZ: -515, radius: 45, kind: 'kill', enemyGroup: 'm10_stockade', needed: 3 },
      { desc: 'කණ්ඩුල රාජකීය ඇතා පිටට නගින්න [E]', targetX: 742, targetZ: -508, radius: 12, kind: 'mount_tusker', voiceOnDone: 'm10_done' },
    ],
  },
  {
    id: 'M11',
    isMain: true,
    title: '11. කළුකොටුවේ කාලතුවක්කු නිහඬ කිරීම',
    giverName: 'සෙනෙවිරත්න සෙනෙවි',
    summary: 'කළුකොටුව පිටත පවුරේ සවිකර ඇති ප්‍රධාන කාලතුවක්කු 3 අක්‍රීය කර බලකොටු දොරටුව විවර කරගන්න.',
    rewardGold: 190,
    rewardSp: 2,
    rewardKarma: 12,
    stages: [
      { desc: 'කළුකොටුව දකුණු දොරටුව අසල කාලතුවක්කු 3 විනාශ කරන්න [E]', targetX: 840, targetZ: -578, radius: 55, kind: 'collect', collectGroup: 'm11_cannons', needed: 3, voiceOnStart: 'm11_start', voiceOnDone: 'm11_done' },
    ],
  },
  {
    id: 'M12',
    isMain: true,
    title: '12. සප්ත මුද්‍රා සහ අවසන් මහා සංග්‍රාමය',
    giverName: 'සෙනෙවිරත්න සෙනෙවි',
    summary: 'කළුකොටුව මැද මළුවට කඩා වැදී යකඩ නැව් සේනාවේ ප්‍රධාන අණදෙන නිලධාරී Lord Commander Alistair Vance පරාජය කර සිංහගිරි ධජය ඔසවන්න!',
    rewardGold: 400,
    rewardSp: 3,
    rewardKarma: 25,
    stages: [
      { desc: 'කළුකොටුව මැද මළුවේ Lord Commander Alistair Vance සහ ප්‍රභූ බලඇණිය පරදවන්න', targetX: 840, targetZ: -640, radius: 65, kind: 'kill', enemyGroup: 'm12_final_boss', needed: 5, voiceOnStart: 'en_vance_intro' },
      { desc: 'කළුකොටුව මැද රන්වන් සිංහගිරි ධජය ඔසවන්න [E]', targetX: 840, targetZ: -640, radius: 10, kind: 'collect', collectGroup: 'm12_flagpole', needed: 1, voiceOnDone: 'm12_win_pin' },
    ],
  },

  // ==================== 12 CULTURAL & EXPLORATION SIDE MISSIONS ====================
  {
    id: 'S1',
    isMain: false,
    title: 'වෙද ගෙදර රන් ගොටුකොළ ඔසුව',
    giverName: 'වෙද මහත්තයා',
    summary: 'මේඝගිරි දිය ඇල්ල අවට වැවෙන දුර්ලභ රන් ගොටුකොළ පැළ 5ක් නෙළා වෙද මහත්තයාට ලබා දෙන්න.',
    rewardGold: 60,
    rewardSp: 1,
    rewardKarma: 12,
    stages: [
      { desc: 'මේඝගිරි දිය ඇල්ල අසලින් රන් ගොටුකොළ පැළ 5ක් නෙළාගන්න [E]', targetX: -810, targetZ: -555, radius: 55, kind: 'collect', collectGroup: 's1_herbs', needed: 5, voiceOnStart: 's1_start' },
      { desc: 'රන්ගම වෙද මහත්තයා වෙත ඔසු භාර දෙන්න [E]', targetX: 41, targetZ: 54, radius: 6, kind: 'talk', npcId: 'veda', voiceOnDone: 's1_done' },
    ],
  },
  {
    id: 'S2',
    isMain: false,
    title: 'යක්දෙස්සාගේ රාත්‍රී තොවිල් ශාන්තිකර්මය',
    giverName: 'යක්දෙස්සා ඇදුරා',
    summary: 'තොවිල් පිටියේ ගැට බෙර හඬ මැද පූජනීය ගිනි පන්දම් 4 දල්වා ගිනි රක්ෂ ආශිර්වාදය ලබාගන්න.',
    rewardGold: 85,
    rewardSp: 1,
    rewardKarma: 10,
    stages: [
      { desc: 'තොවිල් පිටියේ යාග ගිනි පන්දම් 4 දල්වන්න [E]', targetX: -520, targetZ: 820, radius: 40, kind: 'collect', collectGroup: 's2_torches', needed: 4, voiceOnStart: 's2_start' },
      { desc: 'යක්දෙස්සා ඇදුරාගෙන් ආශිර්වාදය ලබාගන්න [E]', targetX: -520, targetZ: 808, radius: 6, kind: 'talk', npcId: 'yak', voiceOnDone: 's2_done' },
    ],
  },
  {
    id: 'S3',
    isMain: false,
    title: 'සැඟවුණු පුස්කොළ පොත් හතර',
    giverName: 'සුමංගල නායක හිමි',
    summary: 'ගල් ලෙන් අසල සැඟවුණු පැරණි රණ ශිල්ප පුස්කොළ පොත් 4 සොයාගන්න.',
    rewardGold: 100,
    rewardSp: 2,
    rewardKarma: 14,
    stages: [
      { desc: 'පැරණි පුස්කොළ පොත් 4 සොයාගන්න [E]', targetX: -380, targetZ: -640, radius: 240, kind: 'collect', collectGroup: 's3_scrolls', needed: 4, voiceOnStart: 's3_start', voiceOnDone: 's3_done' },
    ],
  },
  {
    id: 'S4',
    isMain: false,
    title: 'තුවාල වූ දිවියා සුවපත් කිරීම',
    giverName: 'වන්නියලා බෝරා',
    summary: 'වන මායිමේ උගුලකට හසුවී සිටින දිවියාට ඔසු දමා සුවපත් කර නිදහස් කරන්න (+පින්).',
    rewardGold: 70,
    rewardSp: 1,
    rewardKarma: 18,
    stages: [
      { desc: 'වන මායිමේ තුවාල වූ දිවියාට ඔසු දමා නිදහස් කරන්න [E]', targetX: 360, targetZ: 290, radius: 20, kind: 'collect', collectGroup: 's4_leopard', needed: 1, voiceOnStart: 's4_start', voiceOnDone: 's4_done' },
    ],
  },
  {
    id: 'S5',
    isMain: false,
    title: 'කිතුල් ගස් යායේ පැණි මුට්ටි',
    giverName: 'සෝමේ මාමා',
    summary: 'කිතුල් ගස් යායේ සෝමේ මාමා වෙනුවෙන් කිතුල් පැණි මුට්ටි 4ක් එකතු කර දෙන්න.',
    rewardGold: 55,
    rewardSp: 1,
    rewardKarma: 8,
    stages: [
      { desc: 'කිතුල් ගස් යායෙන් පැණි මුට්ටි 4ක් එකතු කරන්න [E]', targetX: 155, targetZ: -60, radius: 50, kind: 'collect', collectGroup: 's5_pots', needed: 4, voiceOnStart: 's5_start' },
      { desc: 'සෝමේ මාමාට පැණි මුට්ටි භාර දෙන්න [E]', targetX: 132, targetZ: -38, radius: 6, kind: 'talk', npcId: 'tapper', voiceOnDone: 's5_done' },
    ],
  },
  {
    id: 'S6',
    isMain: false,
    title: 'රත්න නිම්නයේ නිල් මැණික් පතල',
    giverName: 'රත්න මැණික් මුදලාලි',
    summary: 'මැණික් පතල අල්ලාගත් මංකොල්ලකරුවන් පරාජය කර නිල් මැණික් පෙට්ටිය නැවත ලබාගන්න.',
    rewardGold: 160,
    rewardSp: 1,
    rewardKarma: 8,
    stages: [
      { desc: 'මැණික් පතලේ මංකොල්ලකරුවන් තිදෙනා පරාජය කරන්න', targetX: 740, targetZ: 635, radius: 40, kind: 'kill', enemyGroup: 's6_bandits', needed: 3, voiceOnStart: 's6_start' },
      { desc: 'නිල් මැණික් පෙට්ටිය ලබාගන්න [E]', targetX: 746, targetZ: 640, radius: 10, kind: 'collect', collectGroup: 's6_gems', needed: 1, voiceOnDone: 's6_done' },
    ],
  },
  {
    id: 'S7',
    isMain: false,
    title: 'මහ වැවේ බිසෝකොටුව ශක්තිමත් කිරීම',
    giverName: 'කුඹල් මෑණියෝ',
    summary: 'මහ වැව් බැම්මේ සොරොව්ව කැඩී යාමට පෙර ගල් කුට්ටි 3ක් තබා බැම්ම ශක්තිමත් කරන්න.',
    rewardGold: 65,
    rewardSp: 1,
    rewardKarma: 16,
    stages: [
      { desc: 'මහ වැව් බැම්මේ පුපුරා ගිය ස්ථාන 3 අලුත්වැඩියා කරන්න [E]', targetX: -145, targetZ: 155, radius: 45, kind: 'collect', collectGroup: 's7_bund', needed: 3, voiceOnStart: 's7_start', voiceOnDone: 's7_done' },
    ],
  },
  {
    id: 'S8',
    isMain: false,
    title: 'මේඝගිරි මහා දාගැබේ පහන් පූජාව',
    giverName: 'ටිකිරි කුමාරි',
    summary: 'මේඝගිරි විහාර මළුවේ ගල් පහන් කණු 5 දල්වා ආශිර්වාද ලබාගන්න.',
    rewardGold: 75,
    rewardSp: 1,
    rewardKarma: 20,
    stages: [
      { desc: 'විහාර මළුවේ ගල් පහන් කණු 5 දල්වන්න [E]', targetX: -760, targetZ: -520, radius: 48, kind: 'collect', collectGroup: 's8_lamps', needed: 5, voiceOnStart: 's8_start', voiceOnDone: 's8_done' },
    ],
  },
  {
    id: 'S9',
    isMain: false,
    title: 'අංගම් මඩුවේ ශූරයින්ගේ අභියෝගය',
    giverName: 'දේවින්ද ආචාර්යතුමා',
    summary: 'දකුණු වන අරණේ ප්‍රවීණ අංගම් ශූරයින් තිදෙනා සමඟ මිත්‍රශීලී සටනකින් ජයගෙන උසස් සටන් පළපුරුද්ද ලබාගන්න.',
    rewardGold: 110,
    rewardSp: 2,
    rewardKarma: 10,
    stages: [
      { desc: 'දකුණු සටන් පිටියේ ප්‍රවීණ අංගම් ශූරයින් තිදෙනා පරදවන්න', targetX: -540, targetZ: 510, radius: 45, kind: 'kill', enemyGroup: 's9_masters', needed: 3, voiceOnDone: 'm1_done' },
    ],
  },
  {
    id: 'S10',
    isMain: false,
    title: 'සිංහගිරි කැටපත් පවුරේ සෙල්ලිපි',
    giverName: 'සුමංගල නායක හිමි',
    summary: 'සිංහගිරි පර්වත බෑවුමේ පැරණි සෙල්ලිපි පුවරු 3 පරීක්ෂා කර ඉතිහාස දැනුම රැස් කරගන්න.',
    rewardGold: 90,
    rewardSp: 1,
    rewardKarma: 14,
    stages: [
      { desc: 'සිංහගිරි පර්වත මාර්ගයේ පැරණි සෙල්ලිපි පුවරු 3 පරීක්ෂා කරන්න [E]', targetX: 0, targetZ: -795, radius: 65, kind: 'collect', collectGroup: 's10_inscriptions', needed: 3, voiceOnDone: 's3_done' },
    ],
  },
  {
    id: 'S11',
    isMain: false,
    title: 'දුම්බර වියමන් සඳහා නිල් අවරිය සායම්',
    giverName: 'ටිකිරි කුමාරි',
    summary: 'ගංගා ඉවුරේ වැවෙන නිල් අවරිය මල් පඳුරු 4ක් එකතු කර ටිකිරි කුමාරිගේ වියමන් මඩුවට ලබා දෙන්න.',
    rewardGold: 70,
    rewardSp: 1,
    rewardKarma: 12,
    stages: [
      { desc: 'ගංගා නිම්නයෙන් නිල් අවරිය සායම් පැළ 4ක් නෙළාගන්න [E]', targetX: 115, targetZ: 375, radius: 55, kind: 'collect', collectGroup: 's11_indigo', needed: 4 },
      { desc: 'ටිකිරි කුමාරි වෙත සායම් භාර දෙන්න [E]', targetX: -21, targetZ: 47, radius: 6, kind: 'talk', npcId: 'tikiri', voiceOnDone: 's8_done' },
    ],
  },
  {
    id: 'S12',
    isMain: false,
    title: 'මහා මාර්ගයේ වෙළඳ ගැල් ආරක්ෂාව',
    giverName: 'සෙනෙවිරත්න සෙනෙවි',
    summary: 'උතුරු මාර්ගයේ ගමන් කරන ගැමි වෙළඳුන්ට පහර දෙන කම්පැනි මුර සෙබළුන් සිව්දෙනා පලවා හරින්න.',
    rewardGold: 120,
    rewardSp: 1,
    rewardKarma: 12,
    stages: [
      { desc: 'ඊසානදිග මාර්ගයේ සතුරු මංකොල්ල මුර කණ්ඩායම පරාජය කරන්න', targetX: 420, targetZ: -290, radius: 45, kind: 'kill', enemyGroup: 's12_highway', needed: 4, voiceOnDone: 'm4_done' },
    ],
  },
];

export interface SkillDef {
  id: string;
  name: string;
  desc: string;
  maxLevel: number;
}

export const SKILLS: SkillDef[] = [
  { id: 'sword',   name: 'සිංහ අසිපත් ප්‍රහාරය', desc: 'කඩු සහ අංගම් පහරවල හානිය +25% කින් වැඩි කරයි.', maxLevel: 3 },
  { id: 'parry',   name: 'පලිහේ ප්‍රතිප්‍රහාරය',  desc: 'පලිහෙන් පහර වැළැක්වීමේ (Parry) කාලය සහ සතුරා අඩපණ වීම වැඩි කරයි.', maxLevel: 3 },
  { id: 'vital',   name: 'මහා ප්‍රාණ ශක්තිය',    desc: 'උපරිම ප්‍රාණ ශක්තිය (HP) +30 කින් ඉහළ නංවයි.', maxLevel: 3 },
  { id: 'stamina', name: 'වනචාරී ජවය',           desc: 'උපරිම ජවය (Stamina) සහ දිවීමේ වේගය වැඩි කරයි.', maxLevel: 3 },
  { id: 'ranged',  name: 'ඉලක්ක ශිල්පය',        desc: 'වන්නි දුන්නේ සහ කොටා තුවක්කුවේ හානිය +30% කින් වැඩි කරයි.', maxLevel: 3 },
];
