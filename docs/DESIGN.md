# Axis design direction

**Datum.** A private instrument for one year, not a productivity dashboard. The interface is built around a single datum line, an oversized date, a mono measurement ledger, and one amber signal. Chrome stays quiet; the content carries the weight.

## Character

Nocturnal, exact, quietly severe. The world is an observatory console and a printed almanac: green-black ink, bone text, a single amber needle.

## What changed

- **Type:** Instrument Sans for the interface, IBM Plex Mono for every figure, Instrument Serif for the date and empty-state display. No uppercase-tracked eyebrow labels, no 700-weight headings.
- **Home:** a real masthead with the day as the large element; training as a single rail; Tonight as the one filled action; habits as square keys; the 2027 pulse as a shared ledger instead of four equal cards.
- **Navigation:** a 216px desktop rail with a hairline active marker; a floating glass dock on mobile.
- **Color:** one tinted neutral ramp, three text roles, amber used only for the live signal, active state and the measurement highlight. No hue gradients, glows or colored shadows.
- **Motion:** one GSAP entrance on Home (datum line draws, blocks rise 14px), skipped under `prefers-reduced-motion`.

## References used

- [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky, CC BY 4.0 — audit order, spacing rhythm, copy restraint, anti-template rules.
- [impeccable](https://github.com/pbakaus/impeccable), Apache 2.0 — Operate-mode restraint, hierarchy, craft floor, verification.
- [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass), MIT — floating-chrome material rules. The WebGL component engine was deliberately **not** installed: it adds a large client bundle to a nightly phone dashboard. Glass is reserved for the mobile dock and dialogs; content panels remain plain.
- GSAP 3 — the single Home entrance timeline.

The result is intentionally not a glass-everywhere or gradient-heavy interface. Glass is a material for floating controls, not a surface for every card.
