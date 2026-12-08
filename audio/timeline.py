# Gimli Glider picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.632 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.711, 2: 12.448, 3: 15.943, 4: 20.455, 5: 22.168, 6: 24.475, 7: 26.810, 8: 28.665, 9: 31.028, 10: 33.392, 11: 36.321, 12: 41.512, 13: 44.781, 14: 48.615, 15: 53.043, 16: 56.481, 17: 58.335, 18: 62.396, 19: 65.494}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: Montreal airport
SETTING_END = SENT[2]                    # blank gauges sentence
HOOP = SENT[2]
SLIP = SENT[2]                           # blank gauges, dripstick clank
BURST = 31.028                           # Luckily, Pearson flew gliders
BURST_SENT = 33.392                      # Unluckily, race track
BLAST = SENT[11]                         # seventeen-minute glide begins
WALL = 53.779                            # nose wheel folded
GALLONS = SENT[4]                        # maths matched, fuel hose
WAVE = SENT[14]                          # sideslip whoosh
TEA = 41.512                             # drag-strip start lights
WAKE = SENT[17]                          # fully metric fleet
SNAP = 53.779                            # nose fold thud, then quiet
DIED2 = SENT[18]
LUCKILY = SENT[9]
UNLUCKY = SENT[10]
VAT = SENT[13]                           # falling-bus analogy
HOOPS = SENT[13]
STRAIN = 46.462                          # bus drops into spot
BALLOON = 56.481                         # all sixty-nine survived swell
POP = 57.793                             # survived pop of relief
AFTER = SENT[14]                         # sideslip / consequence
CENTURY = SENT[18]
THEATRE = SENT[18]                       # repaired, flew to 2008
STILL = SENT[18]
END = DUR

# music dropout: dead stop as the first engine stops, silent through
# the second going quiet, returning on Luckily (glider hobby).
QUAKE = 28.229                           # first engine stopped
DROPOUT_START = QUAKE
RETURN = SENT[9]                         # Luckily, glider hobby
CRASH = SNAP
BOWL_ANALOGY = SENT[13]
LAKE = SENT[18]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
