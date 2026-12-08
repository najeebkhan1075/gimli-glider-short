# Every sound effect + ambience bed of the Gimli Glider short as a cue list timed to the
# narration (timeline.py / words.json), rendered into one stereo SFX stem.
# Levels follow the user's standard mix: each EVENT has a "naive" level (LU relative
# to the voice stem, measured as the event's max momentary loudness) and is placed
# SFX_DB = -6 dB under it; ambience BEDS (integrated loudness) are not reduced.
# All sound is original: synthesized in numpy/scipy by sfx_gen.py / instruments.py.
import math
import numpy as np
from dsp import (SR, ns, tt, rng, dbg, lp, hp, bp, peq, shelf, pan, st, place, fades, widen, make_ir, convolve_st,
                 momentary_max, integrated, colored, smooth_noise, modal)
import sfx_gen as G
import timeline as T

N = ns(T.DUR)
SFX_DB = -6.0


class Cue:
    def __init__(self, t, name, desc, gen, naive, kind="event", p=0.0, extra=0.0, lpf=None, send=0.12, group=None, cut=None):
        self.t, self.name, self.desc, self.gen, self.naive = t, name, desc, gen, naive
        self.kind, self.p, self.extra, self.lpf, self.send, self.cut = kind, p, extra, lpf, send, cut
        self.group = group or name
        self.applied = naive + (SFX_DB if kind == "event" else 0.0) + extra
        self.measured = None


def _cut(gen, dur, fin, fout):
    def g():
        x, a = gen()
        return fades(x, fin, fout), a
    return g


def _env(gen, dur, fin, fout):
    return _cut(gen, dur, fin, fout)


def _pad(x, dur):
    """pad (or trim) a mono clip to exactly dur seconds so `+` never broadcasts wrong"""
    n = ns(dur)
    x = np.asarray(x, float)
    if len(x) >= n:
        return x[:n]
    return np.pad(x, (0, n - len(x)))


def _breweryair(dur, r):
    """Horse Shoe Brewery yard day air: fermenting vats bubbling, breeze, birds (hook-setting)."""
    n = ns(dur)
    x = G.water_bed(dur, r, close=0.7, slosh_rate=0.6) * 0.8
    x += G.breeze(dur, r, 0.9, 0.15, 850) * 0.5  # breeze is already stereo
    x += pan(G.bird_chirps(dur, r, 0.4, "sparrow") * 0.07, 0.5)
    x += pan(G.bird_chirps(dur, r, 0.25, "sparrow") * 0.05, -0.6)
    return x


def _burst_rumble(dur, r):
    """the vat bursting: deep modal rumble that swells, plus grinding rattle."""
    n = ns(dur)
    t = np.arange(n) / SR
    rum = modal(dur, [(38, 1.0, 0.5), (55, 0.8, 0.4), (82, 0.5, 0.25), (120, 0.3, 0.15)], r) * 1.1
    grind = lp(colored(n, r, 1.2), 320, 1) * (0.5 + 0.5 * smooth_noise(n, r, 0.9))
    ratt = G.rattle(dur, r, density=38, heavy=True) * 0.5
    env = np.interp(t, [0, dur * 0.35, dur], [0.4, 1.0, 0.75])
    return st(rum) * env[None, :] + st(grind) * env[None, :] * 0.8 + pan(ratt, 0.0) * env


def _thud(r, big=1.0):
    """soft earth-cave thud: low modal thump + dirt rustle"""
    y = modal(0.4, [(70, 1.0, 0.12), (140, 0.6, 0.07), (260, 0.3, 0.04)], r) * big
    y += bp(r.standard_normal(ns(0.4)), 500, 2500, 1) * np.exp(-tt(0.4) / 0.06) * 0.3 * big
    return y


def _crash(r):
    """the vat bursts: deep boom + big splash + grinding earth"""
    y = G.splash_big(r) * 0.9
    boom = modal(1.6, [(42, 1.0, 0.5), (84, 0.6, 0.32), (168, 0.3, 0.16)], r)
    y = np.pad(y, (0, max(0, ns(1.6) - len(y))))[: ns(1.6)] + boom
    y += G.whoosh(1.6, r, 0.5, 120, 800, 1.0, 0.4, 0.1)
    return y


def _murmur(dur, r, voices, early=False):
    n = ns(dur)
    out = np.zeros((2, n))
    for v in range(voices):
        kind = r.uniform()
        base, scale = ((r.uniform(95, 140), r.uniform(0.95, 1.05)) if kind < 0.45 else
                       (r.uniform(175, 235), r.uniform(1.12, 1.2)) if kind < 0.85 else (r.uniform(260, 330), r.uniform(1.25, 1.35)))
        y = G.babble(dur, r, base, scale, r.uniform(3.6, 4.8), r.uniform(0.55, 0.8), fmax=3400)
        y = lp(y, r.uniform(2200, 3600), 1) * r.uniform(0.3, 1.0)
        out += pan(y, r.uniform(-0.85, 0.85))
    if early:
        for k in range(4):
            h = G.hurrah(r, r.uniform(110, 230), r.uniform(1.0, 1.18))
            place(out, pan(lp(h, 3000, 1) * 0.5, r.uniform(-0.8, 0.8)), r.uniform(0.2, 1.6))
    return fades(out, 0.25, 0.8)


def _groans(r, parts):
    out = np.zeros((2, ns(0.9)))
    for tm, kd, g in parts:
        o = G.oof(r, kd, base=r.uniform(90, 125), scale=r.uniform(0.95, 1.05))
        place(out, pan(o * g, r.uniform(-0.6, 0.6)), tm)
    return out


def _balloon_blow(dur, r):
    """blowing up a balloon: breathy filtered noise swelling as the balloon grows"""
    n = ns(dur)
    t = np.arange(n) / SR
    breath = bp(colored(n, r, 1.0), 900, 1800, 1) * (0.35 + 0.65 * (t / dur))
    stretch = G.creak(dur, r, 60, 140, G.CHAIN, [(0, 0), (0.5, 0.7), (1, 1.0)], 0.2, 0.05) * 0.4
    return st(breath * 0.9) + st(stretch)


def _balloon_pop(r):
    """the balloon pops: sharp crack + low thump"""
    y = G.wood_crack(r) * 1.0
    y = np.pad(y, (0, max(0, ns(0.5) - len(y))))[: ns(0.5)]
    y += modal(0.5, [(90, 1.0, 0.12), (180, 0.5, 0.07)], r) * 0.8
    return y


def cues():
    C = []
    R = rng(1958)
    rr = lambda: rng(int(R.integers(1 << 30)))
    add = C.append

    # ------------------------------------------------ ambience beds (not reduced by the -6 dB event rule)
    add(Cue(0.0, "amb_farm", "airfield air: breeze, birds (hook-setting-action)",
            _cut(lambda: (_breweryair(T.QUAKE, rng(1)), 0.0), T.QUAKE, 0.4, 0.5), -29, "bed", send=0.0))
    add(Cue(T.QUAKE, "amb_blast", "engine-out rumble bed (both engines silent, gentle)",
            _env(lambda: (_burst_rumble(T.RETURN - T.QUAKE, rng(41)), 0.0), T.RETURN - T.QUAKE, 0.2, 0.6),
            -18, "bed", send=0.0))
    add(Cue(T.RETURN, "amb_farm2", "warm air returns (glide-dragstrip-bus-survived-callback)",
            _cut(lambda: (_breweryair(T.DUR - T.RETURN, rng(52)), 0.0), T.DUR - T.RETURN, 0.5, 0.05), -30, "bed", send=0.0))

    # ------------------------------------------------ town (setting)
    add(Cue(3.9, "bell_knock", "drag-strip clank as the silent jet arrives (hook)",
            lambda: (_pad(G.clink(rng(71), 620, 0.5) * 0.9, 0.7) + _pad(_thud(rng(72), 0.7), 0.7), 0.0), -8, send=0.2))
    add(Cue(T.HOOK_END, "family_murmur", "airport murmur, passengers boarding in Montreal",
            lambda: (_murmur(8.0, rng(21), 18, early=False), 0.0), -10, lpf=3600, send=0.35))

    # ------------------------------------------------ the hoop slips, the vat bursts
    add(Cue(T.SLIP, "warning_clank", "blank gauges: dripstick clank + rigging rattle",
            lambda: (_pad(G.clink(rng(22), 900, 0.35) * 0.9, 0.5) + _pad(G.rattle(0.5, rng(23), density=20, heavy=False) * 0.4, 0.5), 0.0), -7, send=0.2))
    add(Cue(T.BURST, "release_clank", "luckily: glider whoosh + brass clink",
            lambda: (_crash(rng(38)) * 0.12 + np.pad(G.timber_tear(rng(33), 0.8) * 0.5, (0, ns(1.6) - ns(0.8))), 0.0), -10, send=0.15))
    add(Cue(T.BLAST, "exploded_hit", "glide begins: air whoosh + cable clink",
            lambda: (_pad(G.clink(rng(24), 1400, 0.3) * 0.8, 1.4) + _pad(G.splash_big(rng(28)) * 0.5, 1.4)
                     + _pad(_thud(rng(27), 1.0), 1.4), 0.0), -6, send=0.2))
    add(Cue(T.WALL, "house_wreck", "nose wheel folds: strain whoosh + soft thud",
            lambda: (G.whoosh(1.4, rng(26), 0.4, 200, 1400, 1.0, 0.25, 0.12)
                     + _pad(_thud(rng(27), 1.2), 1.4) + _pad(G.timber_tear(rng(34), 0.8) * 0.7, 1.4), 0.0), -5, send=0.2))
    add(Cue(T.GALLONS, "doors_smash", "fuel hose: fuel rushing in, too little of it",
            lambda: (_pad(G.splash_big(rng(31)) * 0.9, 2.6)
                     + _pad(G.water_bed(2.6, rng(32), close=1.2, slosh_rate=1.8)[:, :ns(2.6)].mean(0) * 0.9, 2.6), 0.0), -5, send=0.2))
    add(Cue(T.WAVE, "fall_whistle", "sideslip: sideways air whoosh",
            lambda: (G.whoosh(2.4, rng(36), 0.6, 120, 700, 1.0, 0.3, 0.1)
                     + _pad(G.splash_big(rng(35)) * 0.6, 2.4), 0.0), -6, send=0.15))

    # ------------------------------------------------ the victims: tea, the wake, the snap
    add(Cue(T.TEA, "cat_bell", "drag-strip start-light bell (gentle, far)",
            lambda: (G.clink(rng(63), 1900, 0.12) * 0.5, 0.0), -16, p=0.2, send=0.2))
    add(Cue(T.WAKE, "chickens_gone", "hangar murmur, fully metric fleet",
            lambda: (_murmur(3.0, rng(21), 5, early=False), 0.0), -13, lpf=2400, send=0.2))
    add(Cue(T.SNAP, "impact_boom", "nose fold moment: soft thud, then quiet",
            lambda: (_crash(rng(38)) * 0.14, 0.0), -12, send=0.15))

    # ------------------------------------------------ deadpan: groans on "Unluckily..."

    # ------------------------------------------------ explanation: vat, hoops, strain
    add(Cue(T.VAT, "squeeze_creak", "falling bus creak over the parking spot",
            lambda: (st(G.creak(1.8, rng(40), 40, 90, G.CHAIN, [(0, 0), (0.5, 1), (1, 0.6)], 0.25, 0.05) * 0.9)
                     + st(modal(1.8, [(55, 1.0, 0.35), (110, 0.5, 0.2)], rng(41)) * 0.7), 0.0), -9, send=0.15))
    add(Cue(T.STRAIN, "hands_strain", "bus drops in: soft whoosh + suspension creak",
            lambda: (G.whoosh(1.6, rng(42), 0.4, 200, 900, 0.9, 0.3, 0.1)
                     + st(G.creak(1.6, rng(43), 80, 160, G.CHAIN, [(0, 0), (0.6, 1), (1, 0.5)], 0.2, 0.05) * 0.8), 0.0),
            -10, send=0.15))

    # ------------------------------------------------ balloon analogy
    add(Cue(T.BALLOON, "empty_swell", "relief swell as all sixty-nine survived",
            lambda: (_balloon_blow(2.2, rng(44)), 0.0), -10, send=0.1))
    add(Cue(T.POP, "empty_pop", "survived: pop + relief",
            lambda: (_balloon_pop(rng(45)), 0.0), -5, send=0.15))

    # ------------------------------------------------ consequence + callback: tanks, theatre
    add(Cue(T.AFTER, "survived_clank", "sideslip consequence: quiet brass clanks",
            lambda: (_pad(G.clink(rng(46), 1200, 0.3) * 0.8, 0.3) + _pad(G.clink(rng(47), 800, 0.25) * 0.6, 0.3), 0.0), -11, send=0.15))
    add(Cue(T.THEATRE, "crater_steps", "hangar steps as the jet is repaired",
            lambda: (G.stroll_step(rng(48), 0.4) * 0.8, 0.0), -16, p=0.0, send=0.2, group="theatre_step"))
    for k, tm in enumerate([T.THEATRE + 0.8, T.THEATRE + 1.6]):
        add(Cue(tm, "theatre_step", f"quiet hangar step {k + 2}/3, repaired jet",
                (lambda r=rr(): (G.stroll_step(r, 0.4) * 0.8, 0.0)), -16, p=0.2 - 0.2 * k, send=0.2, group="theatre_step"))
    add(Cue(T.DUR - 0.9, "final_chime", "soft triangle chime on the final chord",
            lambda: (G.clink(rng(63), 2600, 0.5) * 0.7, 0.0), -12, p=0.3, send=0.25))
    return C


# ================================================================ render
def render(v_ref, on_event=None):
    """v_ref = integrated loudness of the voice stem (stereo). Returns (stereo stem, cue list with measured levels)."""
    C = cues()
    out = np.zeros((2, N))
    send = np.zeros(N)
    for c in C:
        x, anchor = c.gen()
        x = np.asarray(x, float)
        x = pan(x, c.p) if x.ndim == 1 else x
        if c.cut is not None:
            k = ns(c.cut - (c.t - anchor))
            if 0 < k < x.shape[1]:
                x = fades(x[:, :k], 0.0, 0.02)
        tgt = v_ref + c.applied
        cur = momentary_max(x) if c.kind == "event" else integrated(x)
        if np.isfinite(cur):
            x = x * dbg(tgt - cur)
        if c.lpf:
            x = lp(x, c.lpf, 1)
        c.measured = momentary_max(x) - v_ref if c.kind == "event" else integrated(x) - v_ref
        t0 = c.t - anchor
        place(out, x, t0)
        if on_event:
            on_event(c, x, t0)
        if c.send > 0:
            G._place_mono(send, c.send * x.mean(0), t0)
    field = make_ir(1.1, 77, pre=0.01, hf=1.6, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6), (0.23, 0.2, -0.2)])
    out += 0.55 * convolve_st(send, field)
    out = hp(out, 25, 2)
    end = ns(T.DUR - 0.12)
    out[:, end:] *= np.linspace(1, 0, N - end)[None, :] ** 2
    return out, C
