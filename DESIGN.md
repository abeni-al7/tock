---
name: Tock
description: A week of cron jobs cut as a pianola roll, with red pencil for collisions and blue pencil for the fix.
colors:
  paper: "#f3ead3"
  paper-2: "#ebdfc0"
  paper-3: "#fbf7ec"
  rule: "#6b5d45"
  rule-2: "#cdbf9c"
  rule-3: "#e2d6b6"
  ink: "#2b211a"
  ink-2: "#594836"
  ink-3: "#6f5f4a"
  lacquer: "#1f1a17"
  lacquer-2: "#342b25"
  brass: "#b08d3c"
  brass-text: "#dcc489"
  brass-tint: "#efdfb0"
  red: "#b3261e"
  red-tint: "#f6d9cf"
  blue: "#1f4f99"
  blue-tint: "#dbe4f1"
typography:
  display:
    fontFamily: "'Old Standard TT', 'Bodoni 72', Georgia, serif"
    fontSize: "clamp(1.625rem, 2.4vw, 2.25rem)"
    fontWeight: 700
    lineHeight: 1.1
  wordmark:
    fontFamily: "'Old Standard TT', 'Bodoni 72', Georgia, serif"
    fontSize: "1.625rem"
    fontWeight: 700
    lineHeight: 1
  headline:
    fontFamily: "'Old Standard TT', 'Bodoni 72', Georgia, serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.3
  title:
    fontFamily: "'Old Standard TT', 'Bodoni 72', Georgia, serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "'Hanken Grotesk', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  body-sm:
    fontFamily: "'Hanken Grotesk', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Hanken Grotesk', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
  figure:
    fontFamily: "'Spline Sans Mono', ui-monospace, Menlo, monospace"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.35
  code:
    fontFamily: "'Spline Sans Mono', ui-monospace, Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.6
  axis:
    fontFamily: "'Spline Sans Mono', ui-monospace, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1
rounded:
  none: "0px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
components:
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-ink-hover:
    backgroundColor: "{colors.lacquer-2}"
  button-bar:
    backgroundColor: "{colors.lacquer}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-bar-hover:
    backgroundColor: "{colors.lacquer-2}"
  button-suggested:
    backgroundColor: "{colors.paper-3}"
    textColor: "{colors.blue}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-suggested-hover:
    backgroundColor: "{colors.blue-tint}"
  button-quiet:
    backgroundColor: "{colors.paper-3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-quiet-hover:
    backgroundColor: "{colors.paper-2}"
  input-schedules:
    backgroundColor: "{colors.paper-3}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
  panel:
    backgroundColor: "{colors.paper-3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "16px 24px 24px"
  panel-title:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    typography: "{typography.headline}"
    padding: "8px 24px"
  topbar:
    backgroundColor: "{colors.lacquer}"
    textColor: "{colors.paper}"
    height: "56px"
    padding: "0 24px"
  segment-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    height: "34px"
    padding: "0 12px"
  segment-on-suggested:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.paper}"
  severity-problem:
    backgroundColor: "{colors.red}"
    textColor: "{colors.paper-3}"
    typography: "{typography.label}"
    padding: "1px 8px"
---

# Design System: Tock

## Overview

**Creative North Star: "The Pianola Roll"**

A schedule is music for machines, and Tock reads it the way a roll editor reads a pianola roll: lanes of punched slots on cream paper, wound out of a lacquered piano case with a brass rule. Each job is a lane with a fixed number, each run is a hole as long as the run lasts, and the editor's two pencils carry every judgement. Red pencil marks problems (a chord of starts in one minute, a note held into its own next strike, a splice where the clocks change). Blue pencil draws the suggested schedule over the same roll, with the original holes still visible underneath.

The surface is dense and flat. Panels are sheets of paper ruled with hairlines, square at every corner, with no shadows or gradients anywhere. Depth comes only from paper tone: the page ground, a lighter sheet for panels, a darker strip for titles and the lane margin. Numbers, times and schedules always sit in tabular monospace; printed titles use a Didone serif the way a roll's label would; everything else is a plain grotesk.

The build rejects the category default it was set against: a dark Gantt dashboard of coloured bars, or a pastel calendar.

**Key Characteristics:**
- Cream roll paper ground, dark ink holes, a lacquer bar with a 2px brass rule.
- Two pencils with exclusive meanings: red for problems only, blue for the suggestion only.
- One hairline ruling system at 1px in three weights of tan.
- Square corners everywhere outside the roll's drawn marks.
- Tabular figures everywhere; schedules, times and counts in Spline Sans Mono.
- Lane numbers that follow a job through roll, list and findings, and never reshuffle.

## Colors

Warm paper and brown ink, a black-brown piano shell with one brass accent, and two editor's pencils that are only ever used for their single job.

### Primary
- **Tracker Ink** (ink): the punched holes, body text, the "on" segment and the primary button. Holes read as gaps through to the dark tracker bar behind the paper.
- **Piano Lacquer** (lacquer): the sticky top bar only. Its hover step is **Worn Lacquer** (lacquer-2), shared with the ink button's hover.

### Secondary
- **Brass** (brass): the 2px rule under the top bar, the 2px top edge of the examples menu, the outline of bar buttons and the 3px halo on a highlighted hole. Never a fill.
- **Brass Lettering** (brass-text): the tagline and wordmark glyph on lacquer.
- **Brass Wash** (brass-tint): text selection, the lit lane in the roll margin, a lit finding, the splice tape.

### Tertiary
- **Red Pencil** (red) with **Red Wash** (red-tint): chord brackets and their count circles, held-over runs, cut marks, skipped runs on a clock change, the problem verdict, problem severity badges, line problems and form errors, and the placeholder of a missing run time.
- **Blue Pencil** (blue) with **Blue Wash** (blue-tint): the suggested schedule's holes and rings, the "Suggested" segment when on, the suggestion's outline button, changed values in the suggestion table.

### Neutral
- **Roll Paper** (paper): page ground, roll lanes, day cards, answers.
- **Paper Margin** (paper-2): panel title strips, the roll's lane margin, inactive tabs, quiet hover.
- **Fresh Paper** (paper-3): panels, inputs, the verdict band, alternate lanes, the menu.
- **Rule** (rule): panel and input borders, table header rule, roll frame.
- **Light Rule** (rule-2): dividers between findings and nights, major hour ticks, day card borders, quiet button outline.
- **Faint Rule** (rule-3): table row rules and minute ticks.
- **Ink 2** (ink-2) and **Ink 3** (ink-3): secondary text and metadata; ink-3 also strokes ghost holes and dashed missed runs.

### Named Rules
**The Two Pencils Rule.** Red marks a problem and nothing else; blue marks the suggested schedule and nothing else. Red is never used for emphasis, branding or "danger" styling of controls; blue is never a link or focus colour. Inside the blue layer a problem that remains is still drawn in red.

**The Brass Is a Rule Rule.** Brass appears as lines, outlines and washes on the lacquer and around highlights. It is not a button fill or a text colour on paper.

**The Words Too Rule.** Every red mark has a word, count or shape with it (a circled number, a severity label, a dashed outline), so no problem is told by colour alone.

## Typography

**Display Font:** Old Standard TT (with Bodoni 72, Georgia)
**Body Font:** Hanken Grotesk (with Helvetica Neue, Arial)
**Label/Mono Font:** Spline Sans Mono (with ui-monospace, Menlo)

**Character:** A Didone serif prints the roll's labels; a plain grotesk does the talking; a mono with tabular figures carries every number, time and cron line. The body sets `font-variant-numeric: tabular-nums` globally so figures line up even in prose.

### Hierarchy
- **Display** (700, clamp 1.625 to 2.25rem, 1.1): the verdict sentence only, balanced wrap; turns red when the verdict is a problem.
- **Wordmark** (700, 1.625rem, 1): "Tock" in the top bar.
- **Headline** (700, 1.1875rem, 1.3): panel titles in their paper-margin strip.
- **Title** (700, 1.0625rem, 1.3): clock-change night titles, Share/Explain tab labels; table captions at 1rem.
- **Body** (400, 1rem, 1.5): prose and leads, capped at 82 to 90ch. Findings text sits at 0.9375rem.
- **Body small** (400, 0.875rem): hints, notes, tables, footer.
- **Label** (600, 0.8125rem): verdict cell names, day names, field labels (0.9375rem). Sentence case, no tracking.
- **Figure** (mono 600, 1rem, 1.35): the verdict's numbers.
- **Code** (mono 400, 0.8125rem, 1.6): the schedules textarea and run-time inputs; inline `.mono` runs at 0.875em.
- **Axis** (mono 400 or 600, 11px to 0.75rem): roll hour labels, chord counts, lane numbers, day peaks.

### Named Rules
**The Printed Label Rule.** Old Standard TT is reserved for printed titles: verdict, wordmark, panel titles, night titles, tabs and captions. It is never used for body, buttons or data.

**The Tabular Rule.** Any time, count, schedule or lane number is set in Spline Sans Mono so columns align.

## Layout

A 4:8 two-column work area (left: schedules then the job list; right: verdict, the week, findings, clock changes, suggestion, share and explain), max width 1600px, 24px gutters and padding, under a sticky 56px top bar. Spacing walks a six-step scale (4, 8, 12, 16, 24, 32px); panels pad 16px top and 24px sides and bottom, and section gaps are 24px.

The roll is a two-column grid: a 148px lane margin of numbered job names (28px rows) and a horizontally scrolling SVG of the day. Above it a seven-column strip of day cards, each with a 44px miniature roll and the day's peak.

Below 1180px the columns collapse to one in reading order (schedules, verdict, the week, jobs, findings, clock changes, suggestion, share). Below 760px the top bar wraps with full-width actions, panel padding drops to 12px, the verdict stacks, day cards scroll sideways at 120px each, the lane margin narrows to 112px, and the runs-a-week column is hidden.

## Elevation & Depth

Flat. There are no drop shadows and no gradients. Depth is told by paper tone (paper, paper-3 sheets, paper-2 strips) and by 1px rules. The only `box-shadow` values in the build are flat state rules drawn as lines: a 1px inset ink ring on the selected day, a 3px inset ink underline on the active tab, and an 8px brass-wash spread that extends a lit finding's highlight to its margins. None casts.

### Named Rules
**The Paper Has No Height Rule.** Nothing floats. Even the examples menu is a paper sheet with a rule border and a brass top edge, not a shadowed popover.

## Shapes

Square corners on every box, field, button, badge and panel (0px). Borders are 1px hairlines; the only heavier lines are the 2px brass rule under the bar and the 2px focus outline in ink. Inside the roll, holes are near-square slots (1.5px corner) and pencil rings around a run are slightly rounded (3px), as a hand-drawn pencil ring would be; chord counts sit in 9px-radius circles joined by bracket lines. Missed runs are dashed outlines; the clock-change splice is a zigzag cut over a strip of brass-wash tape, with pasted-in time shaded paper-2.

## Components

### Buttons
Flat, square and plain-spoken.
- **Shape:** square (0px), 40px tall, 16px side padding, 600 weight.
- **Primary (ink):** ink fill, paper text. Hover to worn lacquer.
- **Bar:** on the lacquer bar, a brass outline with paper text; hover fills worn lacquer.
- **Suggestion (line):** blue outline and blue text, hover blue wash. Used only for actions about the suggested schedule.
- **Quiet:** light-rule outline, hover paper margin.
- **Text button:** underlined 600 text, 3px underline offset, used for "Show on the roll".
- **Focus / Disabled:** 2px ink outline at 2px offset; disabled at 55% opacity.

### Segmented switch
Your schedule / Suggested: a ruled box of 34px buttons on fresh paper; the on state fills ink, or blue when "Suggested" is on.

### Panels
- **Corner Style:** square.
- **Background:** fresh paper with a 1px rule border.
- **Title strip:** paper-margin band bled to the panel edges with a rule under it, title in the headline serif, an optional mono count beside it.
- **Internal Padding:** 16px top, 24px sides and bottom (12px on narrow screens).

### Inputs / Fields
- **Style:** fresh paper, 1px rule border, square, 40px minimum. The schedules textarea is mono 0.8125rem/1.6, 260px tall, no wrapping. Run-time inputs are 4.5rem, right-aligned, light-rule border.
- **Focus:** 2px ink outline.
- **Error:** a red-ruled red-wash box listing each line problem with its line number in red mono; a missing run time shows its placeholder in red.

### Navigation
The lacquer top bar: wordmark with a small roll glyph in brass lettering, the tagline in brass lettering, and Examples / Share / Explain as bar buttons on the right. Examples opens a paper menu with a brass top edge. Share and Explain are a two-tab panel whose active tab is fresh paper with an ink underline.

### Tables
Dense data tables at 0.875rem: 700 headers over a rule, rows divided by faint rules, numbers right-aligned. The job list carries the lane number, an underlined job name, schedule in mono, meta in ink-2, run-time input and runs a week.

### Verdict band
A ruled band split 5:7: the verdict sentence in display serif on the left, a 2x2 grid of label and mono figure cells on the right, divided by light rules. The verdict and busiest-minute figure turn red only when they report a problem.

### Findings
A numbered list (F1, F2 in mono) worst first, divided by light rules. Each head has a square severity badge, ink-2 outline by default, red fill with fresh-paper text for problems. Lanes appear as small square mono tags; "Fix" lines carry inline code.

### The Roll (signature)
One lane per job in a fixed order, alternating paper and fresh-paper bands, hour ticks in light rule and minute ticks in faint rule at 1px, crisp edges. Runs are ink holes as long as the run. A chord of starts gets a red bracket and a circled count; a held-over run is a red slot over its successor; a run the clock change skips, doubles or moves is ringed or dashed; the splice is a brass-wash tape with a zigzag cut. In the Suggested view the holes turn blue and ghost holes (dashed ink-3) keep the original punching visible.

## Do's and Don'ts

### Do:
- **Do** keep red for problems and blue for the suggested schedule, and nothing else (The Two Pencils Rule).
- **Do** set every time, count, schedule and lane number in Spline Sans Mono with tabular figures.
- **Do** give each job one lane number and show it wherever the job appears; keep lane order fixed across every view.
- **Do** draw the suggestion over the original, with the original holes still visible.
- **Do** separate with 1px rules (rule, rule-2, rule-3) and paper tone, never with shadows.
- **Do** pair every red mark with a count, word or shape.

### Don't:
- **Don't** round corners on boxes, fields, buttons or badges.
- **Don't** add drop shadows, glows or gradients; depth is paper tone.
- **Don't** fill with brass or use it as text on paper; it is a rule, an outline and a wash.
- **Don't** use Old Standard TT for anything but printed titles.
- **Don't** colour the roll by job; every hole is ink (or blue in the suggestion), and the lane tells you which job.
