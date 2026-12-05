# SVR ART × NM DESIGN — music video (38 s, 9:16)

Cinematic hip-hop video × urban lifestyle × contemporary art × editorial fashion film.
24 bars at 152 BPM (76 half-time), 12 blocks of 2 bars, cut on the beats **detected in the track**.

## Status of the music — read first
**Headlines (Drake) was not provided as a file**, and it cannot be legally extracted from Spotify.
The edit is therefore cut on a **temporary track at the same tempo**: *Trap* (Mixkit, Stock Music
Free License, 152 BPM, 8 soft bars then the beat drops). Everything is placed on the beats the
analysis finds, so switching to Headlines is one command:

```bash
# 1. put the licensed file in 01_MUSIQUE/ (wav, aiff, m4a or mp3)
# 2. in 04_PROJET_MONTAGE/project.json: "music": "01_MUSIQUE/Headlines.wav", "music_is_temp": false
#    (optional: "window_start": seconds in the song, otherwise the drop is put on block 05 automatically)
cd SVR_CLIP_HEADLINES/07_CODE && python3 -m clip.build all
```
Every cut, micro-cut, flash, sound effect, marker and the cue sheet are rebuilt on Headlines' own
kicks, snares and downbeats. For publication on Instagram, the SFX-only version can also be posted
and Headlines added from Instagram's music library (licence handled by the platform).

## Deliverables
| | File |
| --- | --- |
| 1. Final edit (temp music) | `05_RENDERS/SVR_ART_x_NM_DESIGN_INSTAGRAM_1080x1920_24p_TEMP-MUSIC.mp4` |
| 2. Master | `05_RENDERS/SVR_ART_x_NM_DESIGN_MASTER_2160x3840_24p_Rec709.mov` — H.264 High, CRF 12, Rec.709, PCM 24-bit (sound design only, music slot left for Headlines) |
| 3. Editable project | `04_PROJET_MONTAGE/` — `edit.json` (source of truth), CMX3600 EDLs (rushes with source in/out, master reference, Resolve markers), `SVR_EDIT.otio.json` |
| 4. Stock footage used | `02_RUSHES/originaux/` (22 clips used, 39 downloaded) — not in git, re-downloadable: `python3 -m clip.stock fetch <ids>` |
| 5. Original works | `03_OEUVRES/` — the images embedded in `svr-art-site.html` (portrait on sheet music, 4 Paint-Boards, studio photo, exhibition view, logo) |
| 6. Resources & licences | `02_RUSHES/LICENCES.csv` + `LICENCES.json`, `06_DOCUMENTATION/SOURCES_ET_LICENCES.md` |
| 7. Music cue sheet | `06_DOCUMENTATION/CONDUCTEUR_MUSICAL.md` / `.csv`, `01_MUSIQUE/analysis_*.json` + waveform PNG |
| 8. Render scripts | `07_CODE/clip/` — `build`, `music`, `timeline`, `render`, `audio`, `project`, `stock`, `plan`, `art` |
| 9. Instagram | `05_RENDERS/…INSTAGRAM_1080x1920_24p_TEMP-MUSIC.mp4` and `…_SFX-ONLY.mp4` |
| Sound stems | `01_MUSIQUE/stems/` — music, impacts, flashes, paint, ambience, transitions (independent layers) |

## The film
| Time | Block | Picture |
| --- | --- | --- |
| 0:00 | 01 INTRO | city at night, neon — real smoke, red line, **SVR** rises letter by letter |
| 0:03 | 02 LIFESTYLE | anonymous silhouette in the dark, sneakers on the pavement, footsteps (real slow motion) |
| 0:06 | 03 CITY CULTURE | night drive light streaks, rain reflections, train, tunnel, crossing a wet road — STREET |
| 0:09 | 04 STUDIO | the lens opens, hands on the keyboard in red light, **SVR's real studio**: the camera pushes into his designs on screen, a scan line turns them into the painted board — *from the screen to the wood.* |
| 0:12.6 | 05 PROCESS | **the beat drops**: hand and brush, painting under the lamp, brush detail, wood grain, SVR's board under raking light — BY HAND |
| 0:15.8 | 06 PORTRAIT | **the real portrait on sheet music**: slow 3D orbit, macro face / fists / watch, the score (ARPÈGES) → red panel |
| 0:19 | 07 PAINT-BOARD | orbit around the gold-grills board, macro, boards 04 and 05 on the rack |
| 0:22 | 08 URBAN OBJECT | skate decks on the street, top shot of the half-pipe (vertical 4K), graffiti tunnel → the painted deck — CULTURE |
| 0:25 | 09 EXHIBITION | gallery silhouettes, then **SVR's exhibition**: spotlights come on, travelling along the black walls — BLACK WALLS. |
| 0:28 | 10 ARTWORK | the big canvas, the boards on the wall, the portrait whole — *Faces the street already knows.* |
| 0:31.6 | 11 FINAL BUILD-UP | 13 micro-cuts on the detected kicks/snares: shutter, works, streets — FACES / THE STREET / ALREADY / KNOWS. |
| 0:34.7 | 12 SIGNATURE | white flash → paper, SVR ART logo, ART — FR, NM DESIGN × SVR |

Stock figurants are only silhouettes, feet and hands — never presented as SVR; no caption names them.
