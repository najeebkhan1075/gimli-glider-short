#!/usr/bin/env python3
"""Sentence-by-sentence TTS timing fallback for Vasa words.json.
Synthesises each sentence at the same voice/speed as the full voice,
measures durations with ffprobe, distributes words within each sentence
proportionally to character length, then scales everything so the total
matches the full voice.wav duration exactly.
"""
import json, re, subprocess, os, sys

ROOT = "/home/hatch/workspace/gimli-glider-short/voice"
FULL = os.path.join(ROOT, "voice.wav")
SPEED = "135"
TMP = "/tmp/gimli_sent"

def dur(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(r.stdout.strip())

def tts(text, out):
    r = subprocess.run(["/opt/hatch/bin/tts", "speak", "--text", text,
                        "--voice", "default", "--format", "wav",
                        "--speed", SPEED, "--output", out],
                       capture_output=True, text=True, timeout=180)
    if r.returncode != 0 or not os.path.exists(out):
        raise RuntimeError(f"TTS failed for {text!r}: {r.stdout} {r.stderr}")

def main():
    text = open(os.path.join(ROOT, "spoken_text.txt"), encoding="utf-8").read()
    # split into sentences on . ! ? followed by whitespace/newline
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    sentences = [p.strip() for p in parts if p.strip()]
    print(f"{len(sentences)} sentences", flush=True)
    os.makedirs(TMP, exist_ok=True)
    full_dur = dur(FULL)
    print(f"full voice duration: {full_dur:.3f} s", flush=True)

    sent_durs = []
    for i, s in enumerate(sentences):
        out = os.path.join(TMP, f"sent_{i:02d}.wav")
        if not os.path.exists(out):
            tts(s, out)
        d = dur(out)
        sent_durs.append(d)
        print(f"  {i:02d} {d:6.3f}s  {s[:60]}", flush=True)

    total = sum(sent_durs)
    print(f"sum of sentence durations: {total:.3f} s  (diff vs full: {total - full_dur:+.3f} s)", flush=True)
    scale = full_dur / total
    print(f"scale factor: {scale:.4f}", flush=True)

    # Build word timings. Within a sentence: reserve a small gap between words,
    # allocate the rest proportional to (len(word)+1) so short words keep a floor.
    words = []
    t = 0.0
    sent_table = []
    GAP = 0.04
    for s, d_raw in zip(sentences, sent_durs):
        d = d_raw * scale
        ws = s.replace("—", " ").split()
        n = len(ws)
        speak = max(d - GAP * (n - 1), d * 0.5)
        weights = [len(w) + 1 for w in ws]
        wsum = sum(weights)
        cur = t
        for w, wt in zip(ws, weights):
            wd = speak * wt / wsum
            words.append({"word": w, "start": round(cur, 3), "end": round(cur + wd, 3)})
            cur += wd + GAP
        sent_table.append({"sentence": s, "start": round(t, 3), "end": round(t + d, 3),
                           "duration": round(d, 3), "words": n})
        t += d
    # force exact end
    words[-1]["end"] = round(full_dur, 3)

    # verify: every word of the spoken text appears exactly once, in order
    flat = text.replace("—", " ").split()
    assert [w["word"] for w in words] == flat, "word mismatch!"
    assert len(words) == len(flat)
    # verify monotonic, no overlap
    for a, b in zip(words, words[1:]):
        assert b["start"] >= a["end"] - 0.001, (a, b)

    with open(os.path.join(ROOT, "words.json"), "w", encoding="utf-8") as f:
        json.dump(words, f, indent=1)
    with open(os.path.join(ROOT, "sentences.json"), "w", encoding="utf-8") as f:
        json.dump({"full_duration": full_dur, "sentence_sum_raw": total,
                   "scale": scale, "sentences": sent_table}, f, indent=1)
    print(f"wrote {len(words)} words, last end {words[-1]['end']} s", flush=True)

if __name__ == "__main__":
    main()
