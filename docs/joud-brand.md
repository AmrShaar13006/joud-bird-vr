# Joud brand sheet for Joud Bird

Source: "JOUD CAMPAIGN 2026" print file by TONE design studio (local copy:
`docs/brand/JOUD_26_PRINT_FILE.pdf`, page images in `docs/brand/pages/`, never committed).
Joud has granted permission and DSC holds the font licences. This sheet describes the brand;
it does not reproduce Joud's artwork.

## Character and story
- Official Arabic name: **العصفورة جود** (short form: عصفورة جود). Use this, not "طائر جود".
- Story (page 4): the bird knows one thing: every good deed is a seed, every seed becomes a fruit,
  and the real fruit is the impact people leave. She visits cafés and restaurants and sits with
  you through every experience: your cup, your plate, a conversation.
- Hashtag: **#طلعتنا_اليوم**

## Taglines (page 6) and poster lines (page 8)
| Arabic | Use in the game |
|---|---|
| كل فعل خير: بذرة نزرعها | Attract panel subtitle |
| بذرتك اليوم: ثمرة تبقى | Game Over, good score |
| الثمرة في الأثر اللي تتركونه | Game Over, any score |
| جودكم يسوي الفرق | New best score |
| أنا أدعم جود | Landing page / Attract badge |
| معكم، الخير يزهر | Footer / ending line |
| كل كوب نزرع بذرة.. لنحصد زهرة الخير | Optional, café theme |

Tone: warm Saudi colloquial (اللي، يسوي، مو), short, hopeful, never preachy. Exclamation marks
are used sparingly ("!!" only on the bold poster).

## Colour

### Official palette (JOUD_BRANDING_2026.ai p.9)
Source: `docs/brand/JOUD_BRANDING_2026.ai` (local only, 152 MB, never committed), page 9. That
file is the design base for all UI, ahead of this sheet and the print file. **For UI work these
ten swatches replace the sampled campaign table further down.** The mascot colours and the
colours in the game world's code stay as they are.

| Swatch | Hex | UI role |
|---|---|---|
| Cream | #F5EEE7 | Light screen ground, text on dark fields, sticker keyline |
| Peach | #EDCAB2 | Input fills, quiet cards, disabled states |
| Yellow | #F8EA9B | Main colour field (home, results panels) |
| Red | #C45435 | Accent fields; cream text on it only at 24 px and up |
| Orange | #D18C62 | Decoration and illustrations only, no text |
| Brown | #6E3219 | Body and error text on light grounds, flat offset shadow |
| Rose | #BA7984 | Decoration only, no text |
| Blue | #709BE3 | Decoration and the guest badge outline, no text on it |
| Green | #648A64 | Illustration grounds, no text on it |
| Dark green | #33582F | Primary button, dark fields, headlines on light grounds |

Text pairs (WCAG contrast: body text at least 4.5:1, headlines of 24 px or more at least 3:1):

| Text on ground | Ratio | Use |
|---|---|---|
| Cream on dark green | 7.09 | Any size |
| Cream on brown | 8.56 | Any size |
| Cream on red | 3.91 | Headlines of 24 px or more only |
| Dark green on yellow | 6.69 | Any size |
| Dark green on cream | 7.09 | Any size |
| Dark green on peach | 5.31 | Any size |
| Brown on yellow | 8.08 | Any size |
| Brown on cream | 8.56 | Any size |
| Brown on peach | 6.42 | Any size |

Not used for text: red on cream (3.91, so error messages are brown text with a red marker),
and cream on green (3.41), blue (2.44), orange (2.39) or rose (2.97). Touch targets are at
least 44 px.

### Earlier sources
Mascot colours (exact, from `docs/joud-brief.json`): body #FCF1EA · vest #FCE3C6 · green #248F59 ·
dark green #005D2A · pink #E46A85 · yellow #FFE672 · peach #FFC59B · orange trim #FE7A45 ·
buttons #91250F · glasses #555655.

Campaign artwork colours (sampled from the print file, pages 8–16, approximate ±8 per channel;
replaced for UI work by the official palette above):
| Role | Hex |
|---|---|
| Butter yellow (most used background) | #F8E888 |
| Sky blue (flowers, cup sleeves, calendar 3) | #5898D8 |
| Red-orange (bold "أدعم" boxes, calendar 1) | #E84818 |
| Deep green (sticker sheet, "أنا أدعم جود" box) | #085828 |
| Leaf green (poster ground) | #288858 |
| Rose pink (flowers) | #D87888 |
| Orange (flower centres) | #E88848 |
| Cream (paper) | #F8E8C8 |
| Peach (sticker background) | #F8B898 |
| Brick red (vase, details) | #981808 |

For the VR game (14 Nov): backgrounds of yellow, green or red-orange with cream/white text; never
grey UI chrome. For phone UI, the official palette's text pairs above replace this line.

## Typography
| Role | Typeface | Notes |
|---|---|---|
| Arabic display (all campaign headlines and taglines) | **DG Mataryah** | Heavy, blocky, geometric; uses long kashida stretches ("جـــود", "ادّعـــم") as a graphic device |
| Latin labels (TONE's document layout only) | Atyp Display | The agency's presentation font, **not** part of the Joud campaign look; don't use it in the game |
| Latin calendar headings ("NOVEMBER") | Chunky display serif, outlined in the file | Name unknown; not needed for the game |

The PDF only embeds tiny subsets (DG Mataryah ≈ 8 KB, a dozen glyphs, no Arabic shaping tables),
so the licensed font files must come from DSC's licence (see `docs/brand/fonts/README.md`).
The phone screens use Lalezar (display) and Baloo Bhaijaan 2 (text) instead, as drawn in the
approved designs (see UI design rules below).

## Visual motifs
- Hand-painted gouache florals: big red, pink and blue flowers with orange centres, dark green
  leaves and stems, small sparkles (four-point stars) and crescent moons.
- Flat, saturated colour blocks; no gradients in the artwork, no gloss.
- Stacked boxes (100 × 50 cm campaign boxes) with one word each: أنا / ادّعم / جود.
- Cafés: cups and cup sleeves with the bird peeking over the rim.
- The bird appears whole and friendly; silhouettes and peeking poses are used on posters.

## Game application (VR, 14 Nov; the phone follows the UI design rules below)
- Obstacles: stacked campaign boxes in yellow / green / red-orange, with painted-flower faces.
- World: butter-yellow or soft blue sky, a ground strip of painted flowers and leaves.
- Score effects: petals and four-point sparkles in the campaign colours.
- Panels: solid colour blocks (green or red-orange) with cream DG Mataryah headlines; the
  bird peeking from a panel corner.
- Keep text Arabic-first, right-aligned, large.

## UI design rules (phone screens; brand board approved 29 Nov, batch 1 approved 5 Dec 2026)
The screens are drawn first on a Design canvas in Amr's Claude project, approved, then built.
- **Sources:** `JOUD_BRANDING_2026.ai` is the source of truth (local only, never committed).
  Colours only from its page-9 palette, with the text pairs above. Taglines only from the print
  file's pages 4–6.
- **Type:** Lalezar for display, Baloo Bhaijaan 2 for text, Latin digits, kashida only in display
  lines.
- **Style:** flat colour fields, sticker tiles with a keyline and a flat brown offset shadow. No
  gradients, glass, glow or grey.
- **Flowers:** never a cut-off or lone flower head. A flower appears only as a whole illustration
  in a sticker tile, in a slot kept for it, never over text, buttons or the game scene, and at
  most one tile per screen. The keyline is dark green on cream grounds and cream on dark ones.
  Home, ready and results (screens over the game) have no flowers.
- **Joud** (as drawn in the approved batch): never two Jouds on one screen. The 3D Joud on home,
  ready and results; drawn Joud only on flat screens. Gouache crops never cover Joud's face or glasses.
- **Words:** public nicknames match their grammatical gender. DSC credit only on home and
  account. Club contact: dc-team@yu.edu.sa.
