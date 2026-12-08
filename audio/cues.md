# Gimli Glider - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed via `lean_mix.py` + ffmpeg alimiter (same stems/automation as `mix.py`; lean path used under VM memory pressure).
Voice = `voice/voice.wav`, gain only. Music +3 dB standard section targets, ducked under speech; SFX events -6 dB. Music dead stop at 28.229s (first engine stops), silent through the second going quiet, warm return on Luckily 31.028s; second dead stop at nose fold 53.779s.
`mix.wav`: 48 kHz stereo 24-bit, 67.632 s, measured -14.0 LUFS integrated / -1.4 dBTP true peak (ffmpeg ebur128). Stems in `stem_voice/music/sfx.wav` (gitignored).

## SFX cues (time s, name, what, applied LU vs voice)
```
0.000 amb_farm airfield air: breeze, birds (hook-setting-action) applied=-29.0 measured=-29.000000000000032
28.229 amb_blast engine-out rumble bed (both engines silent, gentle) applied=-18.0 measured=-18.00000000000014
31.028 amb_farm2 warm air returns (glide-dragstrip-bus-survived-callback) applied=-30.0 measured=-30.000000000000046
3.900 bell_knock drag-strip clank as the silent jet arrives (hook) applied=-14.0 measured=-13.999999999999918
4.711 family_murmur airport murmur, passengers boarding in Montreal applied=-16.0 measured=-16.13873431990311
12.448 warning_clank blank gauges: dripstick clank + rigging rattle applied=-13.0 measured=-12.999999999999975
31.028 release_clank luckily: glider whoosh + brass clink applied=-16.0 measured=-15.999999999999954
36.321 exploded_hit glide begins: air whoosh + cable clink applied=-12.0 measured=-12.000000000000014
53.779 house_wreck nose wheel folds: strain whoosh + soft thud applied=-11.0 measured=-11.000000000000199
20.455 doors_smash fuel hose: fuel rushing in, too little of it applied=-11.0 measured=-11.000000000000007
48.615 fall_whistle sideslip: sideways air whoosh applied=-12.0 measured=-12.000000000000004
41.512 cat_bell drag-strip start-light bell (gentle, far) applied=-22.0 measured=-21.999999999999975
58.335 chickens_gone hangar murmur, fully metric fleet applied=-19.0 measured=-19.305475343473955
53.779 impact_boom nose fold moment: soft thud, then quiet applied=-18.0 measured=-18.000000000000018
44.781 squeeze_creak falling bus creak over the parking spot applied=-15.0 measured=-14.999999999999897
46.462 hands_strain bus drops in: soft whoosh + suspension creak applied=-16.0 measured=-15.99999999999999
56.481 empty_swell relief swell as all sixty-nine survived applied=-16.0 measured=-15.999999999999876
57.793 empty_pop survived: pop + relief applied=-11.0 measured=-11.000000000000014
48.615 survived_clank sideslip consequence: quiet brass clanks applied=-17.0 measured=-17.000000000000068
62.396 crater_steps hangar steps as the jet is repaired applied=-22.0 measured=-21.999999999999833
63.196 theatre_step quiet hangar step 2/3, repaired jet applied=-22.0 measured=-22.00000000000031
63.996 theatre_step quiet hangar step 3/3, repaired jet applied=-22.0 measured=-22.000000000000117
66.732 final_chime soft triangle chime on the final chord applied=-18.0 measured=-18.000000000000025
```
