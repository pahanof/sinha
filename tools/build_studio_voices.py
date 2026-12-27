import os, json

PROJECT = r"C:\Users\pahan\Desktop\sons-of-wellassa"
VOICE_BIN_DIR = os.path.join(PROJECT, r"site\_external\html-classic.itch.zone\html\21963024-2908198\voice")
ROOT = os.path.join(PROJECT, "sinhagiri-asipatha")
OUT_DIR = os.path.join(ROOT, "public", "voices")
os.makedirs(OUT_DIR, exist_ok=True)

# Clean old synthesized files so no fast-rate TTS MP3s remain!
for old_fn in os.listdir(OUT_DIR):
    os.remove(os.path.join(OUT_DIR, old_fn))

catalog = json.load(open(os.path.join(ROOT, "tools", "extracted_voice_catalog.json"), encoding="utf-8"))

FORBIDDEN = [
    "වෙල්ලස්ස", "wellassa", "කැප්පෙටිපොළ", "keppetipola", "උක්කුරාල", "ukkurala",
    "බදුල්ල", "badulla", "අලුපොත", "alupotha", "පරණගම", "paranagama", "වැල්ලවාය",
    "බුත්තල", "මැදගම", "පස්සර", "කොටබෝව", "බිබිල", "බින්තැන්න", "මොනරාගල",
    "මඩුගල්ලේ", "කිවුලේගෙදර", "විල්බාවේ", "මහනුවර", "විල්සන්"
]

def find_clip(sec_prefix=None, who=None, substr=None):
    for r in catalog:
        txt = (r["say"] + " " + r["eng"]).lower()
        if any(f in txt for f in FORBIDDEN):
            continue
        if sec_prefix and not r["sec"].strip().startswith(sec_prefix):
            continue
        if who and r["who"] != who:
            continue
        if substr and substr not in r["say"]:
            continue
        return r
    raise RuntimeError(f"Clip not found: sec={sec_prefix} who={who} substr={substr}")

STUDIO_SELECTIONS = {
    # --- CINEMATIC PROLOGUE (4-part grave elder narrator!) ---
    "intro_1": ("පුරාණ කතාකරු", "NAR", find_clip("sol.told", "NAR", "අපේ සිරිත් විරිත්")),
    "intro_2": ("පුරාණ කතාකරු", "NAR", find_clip("sol.told", "NAR", "දියේ ඇඳපු ඉරි")),
    "intro_3": ("පුරාණ කතාකරු", "NAR", find_clip("sol.told", "NAR", "අපේ ලුණු")),
    "intro_4": ("පුරාණ කතාකරු", "NAR", find_clip("sol.told", "NAR", "රජවරු වගේ නැගිට්ට")),

    # --- MAIN QUEST 1: අංගම් මඩුවේ පළමු පරීක්ෂණය ---
    "m1_start_1": ("දේවින්ද ගුරුන්නාන්සේ", "GUR", find_clip("m2.cuts", "UKK", "ඉස්සෙල්ලා ම කඩුව")),
    "m1_guard_tip": ("දේවින්ද ගුරුන්නාන්සේ", "GUR", find_clip("m2.guard", "UKK", "දැන් පලිහ")),
    "m1_roll_tip": ("දේවින්ද ගුරුන්නාන්සේ", "GUR", find_clip("m2.roll", "UKK", "පලිහෙන් නවත්තන්ට")),
    "m1_start_2": ("දේවින්ද ගුරුන්නාන්සේ", "GUR", find_clip("m12.fight", "GUR", "මෙන්න මගේ ගෝලයෝ")),
    "m1_done": ("දේවින්ද ගුරුන්නාන්සේ", "GUR", find_clip("m12.end", "GUR", "අංගම් කියන්නේ ඒකට")),

    # --- MAIN QUEST 2: රන්ගම වී කරත්තය සහ කම්මල ---
    "m2_smith_greet": ("රන්හාමි කම්මල්කරු", "SMITH", find_clip("m10.cut", "SMI", "කඩුව ගෙනාවා ද")),
    "m2_start_1": ("ගැමි කාන්තාව", "VF", find_clip("convoy.told.f", "VF1", "කරත්තයක් අරන්")),
    "m2_plea": ("ගැමි වැඩිහිටියා", "VM", find_clip("m1.rice", "SIR", "අන්තිම වී ටික")),
    "m2_done_1": ("ගැමි මව", "VF", find_clip("m9.end", "WO1", "වී ගෙනාවා")),
    "m2_done": ("රන්හාමි කම්මල්කරු", "SMITH", find_clip("m10.end", "SMI", "පරණ කඩුවක් නොවෙයි")),

    # --- MAIN QUEST 3: වන්නියලාගේ දුනු ශිල්පය ---
    "m3_bora_greet": ("වන්නියලා බෝරා", "BORA", find_clip(None, "HUN", "දුන්නේ සද්දේ කාටවත්")),
    "m3_start_1": ("වන්නියලා බෝරා", "BORA", find_clip("bow.again", "HUN", "හුස්ම අල්ලාගෙන")),
    "m3_stealth": ("වන්නියලා බෝරා", "BORA", find_clip("m5.walk", "HUN", "පහත් වෙන්ට")),
    "m3_done_1": ("වන්නියලා බෝරා", "BORA", find_clip("bow.done", "HUN", "අතත් ඇහැත්")),
    "m3_done": ("වන්නියලා බෝරා", "BORA", find_clip("bow.done", "HUN", "මේ දුන්න මගේ අප්පගේ")),

    # --- MAIN QUEST 4: ටිකිරි මැණිකේගේ රහස් සංදේශය ---
    "m4_start_1": ("ටිකිරි මැණිකේ", "TIKIRI", find_clip("m1.weave", "MEN", "නිලමේට මාව මතක ද")),
    "m4_start_2": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("gempits.done", "ME", "එහෙනං මම තනියම යන්නම්")),
    "m4_done": ("සෙනෙවිරත්න දිසාවේ", "DISAWE", find_clip("m15.end", "KEP", "අපි හැමෝගේ ම සටනක්")),

    # --- MAIN QUEST 5: දෙමෝදර දුර්ගයේ වෙඩි බෙහෙත් වැටලීම ---
    "m5_start_1": ("සෙනෙවිරත්න දිසාවේ", "DISAWE", find_clip("m13.wait", "UKK", "හුස්ම ගන්න සද්දෙවත්")),
    "m5_barrels": ("සෙනෙවිරත්න දිසාවේ", "DISAWE", find_clip("m14.water", "KIV", "පීප්ප තුන")),
    "m5_done": ("සෙනෙවිරත්න දිසාවේ", "DISAWE", find_clip("m13.gun", "UKK", "මේ තුවක්කුව ගන්ට")),

    # --- MAIN QUEST 6: සිංහගිරි පර්වතයේ පූජනීය වස්තුව ---
    "m6_monk_intro": ("සුමංගල නායක හිමි", "MONK", find_clip("m15.cut", "MON", "අනර්ඝ දෙයක්")),
    "m6_start_1": ("පණිවිඩකරු", "VM", find_clip("gempits.done", "MES", "සිංහ ගල මුදුනේ")),
    "m6_climb_wind": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m28.stair", "ME", "හුළඟ හරි සැරයි")),
    "m6_climb_more": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m28.way", "ME", "තව උඩට යන්ට")),
    "m6_done": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m28.fire", "ME", "කඳු මුදුන්වල ගිනි")),

    # --- MAIN QUEST 7: රාජකීය හස්තියා මුදාගැනීම ---
    "m7_start_1": ("ඇත්ගොව්වා කිරිබණ්ඩා", "BORA", find_clip("m11.cut", "MAH", "මැණිකාව ගෙනිච්චා")),
    "m7_gentle": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m11.free", "ME", "බය වෙන්ට එපා")),
    "m7_done": ("ඇත්ගොව්වා කිරිබණ්ඩා", "BORA", find_clip("m11.end", "MAH", "මාව දැක්ක ගමන්")),

    # --- MAIN QUEST 8: කළුකොටුවේ අවසන් මහා සටන ---
    "m8_start_1": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m28.court", "ME", "සිංහයාගේ දොරකඩ")),
    "m8_yard": ("සෙනෙවිරත්න දිසාවේ", "DISAWE", find_clip("m23.yard", "KIV", "මිදුල අපි අල්ලගත්තා")),
    "m8_boss": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m28.meet", "ME", "මේ රට උඹලාගේ නොවෙයි")),
    "m8_win_pin": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m28.won", "ME", "උඹේ ජීවිතේ මට එපා")),
    "m8_win_pav": ("සෙනෙවිරත්න දිසාවේ", "DISAWE", find_clip("m6.men", "CRO", "සිංහලේට ජයවේවා")),
    "m8_celebrate": ("අණ බෙරකරු", "VM", find_clip("news.27.99", "BER", "සන්තෝසෙට")),

    # --- 8 SIDE MISSIONS (100% Real Studio Human Voices!) ---
    "s1_start": ("වෙද මහත්තයා", "VEDA", find_clip("potions.heal", "VED", "තුවාල සුව කරන්ට ගොටුකොළ")),
    "s1_done": ("වෙද මහත්තයා", "VEDA", find_clip("m19.back", "VED", "හරියට ම හරි")),

    "s2_start": ("යක්දෙස්සා ඇදුරා", "YAK", find_clip("m24.begin", "EDU", "තුනුරුවනේ සරණයි")),
    "s2_torch": ("ගැට බෙරකරු", "VM", find_clip("m24.fire", "BER", "ගින්දර අහසට ම")),
    "s2_yaka": ("මහසෝන් රක්ෂයා", "YAK", find_clip("m24.yaka", "YAK", "කවුද මට කතා කළේ")),
    "s2_done": ("යක්දෙස්සා ඇදුරා", "YAK", find_clip("m24.end", "EDU", "පලයන් මහසෝනා")),

    "s3_start": ("සුමංගල නායක හිමි", "MONK", find_clip("sp.iron", "MA1", "යකඩේට බය නැති")),
    "s3_done": ("සුමංගල නායක හිමි", "MONK", find_clip("sp.breath.done", "MA1", "මේ වචන හිතේ")),

    "s4_start": ("අණ බෙරකරු", "BORA", find_clip("news.0.97", "BER", "කැලේ කොටියෙක් ඉන්නවා")),
    "s4_done": ("වන්නියලා බෝරා", "BORA", find_clip("sp.veil.done", "MA2", "අඳුරත් නුඹේ මිතුරෙක්")),

    "s5_start": ("සෝමේ මාමා", "TAPPER", find_clip("tappers.down", "VM1", "තෙලිජ්ජ හොඳට ලැබුණා")),
    "s5_done": ("සෝමේ මාමා", "TAPPER", find_clip("tappers.drink", "VM1", "ගහෙන් බාපු තෙලිජ්ජ")),

    "s6_start": ("රත්න මැණික් මුදලාලි", "GEM", find_clip("s.gem", "VM1", "මැණික් ගල් තුනක්")),
    "s6_done": ("රත්න මැණික් මුදලාලි", "GEM", find_clip("gempits.gem", "VM1", "අම්මෝ, මැණිකක්")),

    "s7_start": ("කුඹල් නැන්දා", "POTTER", find_clip("sp.arm", "MA1", "ගලක බර දන්නේ")),
    "s7_done": ("කුඹල් නැන්දා", "POTTER", find_clip("sp.arm.done", "MA1", "ඒ බර දැන් නුඹේ අතේ")),

    "s8_start": ("සුමංගල නායක හිමි", "MONK", find_clip("s.lamp", "MON", "අද පෝය දවස")),
    "s8_done": ("බැතිමතුන්", "TIKIRI", find_clip("m26.sadhu", "CRO", "සාදු! සාදු!")),

    # --- CONTEXTUAL WORLD, PIN/PAV DHARMA, MOUNTS, MANTRAS & COMBAT ---
    "amb_greet_m1": ("ගැමියා", "VM", find_clip("gates.red", "VM1", "ආයුබෝවන් නිලමේ!")),
    "amb_greet_m2": ("ගම් මුලාදෑනි", "VM", find_clip("villages.help", "HED", "ආයුබෝවන් නිලමේ")),
    "amb_greet_m3": ("ගැමියා", "VM", find_clip("kind.good.m", "VM1", "හිතට හයියක්")),
    "amb_greet_f1": ("ගැමි කාන්තාව", "VF", find_clip("folk.f", "VF1", "ආයුබෝවන් නිලමේ! බුදු සරණයි")),
    "amb_greet_f2": ("ගැමි කාන්තාව", "VF", find_clip("kind.good.f", "VF1", "සුබ දවසක්")),
    "amb_pin_m":    ("ගැමියා", "VM", find_clip("good.m", "VM1", "ගමට ම පිනක්")),
    "amb_pin_f":    ("ගැමි කාන්තාව", "VF", find_clip("good.f", "VF1", "තුනුරුවන්ගේ සරණයි")),
    "amb_pav_m":    ("ගැමියා", "VM", find_clip("bad.m", "VM1", "පවක්")),
    "amb_pav_monk": ("සුමංගල නායක හිමි", "MONK", find_clip("bad.monk", "MON", "තාම පරක්කු නැහැ, පින් කරන්ට")),
    "amb_warn_m":   ("ගැමියා", "VM", find_clip("kind.warn.m", "VM1", "රතු හැට්ටකාරයෝ ළඟ පාත")),
    "amb_warn_f":   ("ගැමි කාන්තාව", "VF", find_clip("kind.warn.f", "VF1", "ඉංගිරිසි හේවායෝ ළඟ")),
    "amb_gift_food":("ගැමි මව", "VF", find_clip("kind.food.f", "VF1", "මුකුත් නොකා යන්ට එපා")),
    "amb_gift_ammo":("ගැමියා", "VM", find_clip("kind.balls.m", "VM1", "උණ්ඩ ටික මම හංගලා")),
    "amb_monk_1":   ("සුමංගල නායක හිමි", "MONK", find_clip("folk.monk", "MON", "තෙරුවන් සරණයි")),
    "amb_monk_bless":("සුමංගල නායක හිමි", "MONK", find_clip("kind.bless", "MON", "පිරිත් නූල අතේ")),
    "amb_smith_1":  ("රන්හාමි කම්මල්කරු", "SMITH", find_clip("crafts.smith", "SMI", "යකඩ රතු වෙලා")),
    "amb_crier_1":  ("අණ බෙරකරු", "VM", find_clip("news.call", "BER", "අණ බෙරයි")),
    "amb_crier_2":  ("අණ බෙරකරු", "VM", find_clip("news.0.96", "BER", "සුදු දාගැබේ පහන්")),

    # --- HERO ACTIONS, MOUNTS, COMBAT & MANTRAS ---
    "amb_hero_greet":   ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("joke.ask", "ME", "කියන්ට බලන්ට")),
    "amb_hero_mount":   ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m27.race", "ME", "දුවපං පුතේ")),
    "amb_hero_elephant":("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("ride.elephant", "ME", "ඇතින්න මට ටික")),
    "amb_hero_cart":    ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("ride.cart", "ME", "කරත්තේ මට ටික")),
    "amb_hero_battle1": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m27.race", "ME", "කොහොම ද ඒක")),
    "amb_hero_battle2": ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m28.fight", "ME", "තව ටිකයි")),
    "amb_hero_win":     ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("m27.race", "ME", "අපි දින්නා පුතේ")),
    "mantra_power":     ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("cast.arm", "ME", "ඇතාගේ බලේ")),
    "mantra_heal":      ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("cast.breath", "ME", "කොළේ පණ")),
    "mantra_stealth":   ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("cast.veil", "ME", "අඳුරේ, මාව හංගපන්")),
    "mantra_rain":      ("මේඝවර්ණ බණ්ඩාර", "HERO", find_clip("cast.rain", "ME", "වැස්සේ, වරෙන්")),

    # --- ENEMY ALERTS (Real studio voices!) ---
    "amb_guard_alert1": ("සතුරු මුර නායක", "GUARD", find_clip("m20.mad", "MAD", "නවතින්ට!")),
    "amb_guard_alert2": ("සටන් අණදෙන්නා", "GUARD", find_clip("m14.wave", "KIV", "මෙන්න උන් එනවා")),
}

manifest = {}
pack_cache = {}

for key, (speaker_name, who_tag, rec) in STUDIO_SELECTIONS.items():
    pack_num, start_b, end_b = rec["loc"]
    if pack_num not in pack_cache:
        pack_cache[pack_num] = open(os.path.join(VOICE_BIN_DIR, f"{pack_num}.bin"), "rb").read()
    ogg_bytes = pack_cache[pack_num][start_b:end_b]
    assert ogg_bytes[:4] == b"OggS", f"Invalid OGG header for {key}!"
    out_fn = f"{key}.ogg"
    open(os.path.join(OUT_DIR, out_fn), "wb").write(ogg_bytes)
    manifest[key] = {
        "who": who_tag,
        "speaker": speaker_name,
        "text": rec["say"],
        "url": f"voices/{out_fn}",
    }

print(f"Extracted {len(manifest)} 100%-REAL studio human-acted Sinhala OGG voice clips!")

for k, v in manifest.items():
    low = v["text"].lower()
    for f in FORBIDDEN:
        assert f not in low, f"Forbidden word {f} in {k}: {v['text']}"

ts_path = os.path.join(ROOT, "src", "data", "voiceManifest.ts")
ts = "// 100% Real Studio Human-Acted Kandyan Sinhala Voice Manifest\n"
ts += "export interface VoiceLine { who: string; speaker: string; text: string; url: string; }\n"
ts += "export const VOICE_LINES: Record<string, VoiceLine> = " + json.dumps(manifest, ensure_ascii=False, indent=2) + ";\n"
open(ts_path, "w", encoding="utf-8").write(ts)
print("Wrote verified voiceManifest.ts successfully!")
