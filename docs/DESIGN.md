# Axis design direction

**Aurora.** A private instrument for one year, floating on a living field. The background is a slow aurora of emerald, amber and coral; the interface sits above it in liquid glass. The structure stays exact: a datum line, an oversized date, a mono measurement ledger, and one warm signal.

## Character

Alive, nocturnal, precise. The world is an observatory console at night, with colored light leaking in from outside and smoked glass in front of it.

## What changed

- **Field:** three large, slowly drifting color orbs (emerald, amber, coral) plus a fine grain layer. One CSS animation per orb; frozen under `prefers-reduced-motion`.
- **Structure:** Home, finance ledgers, fitness rails, skills and settings cards are smoked glass: `backdrop-filter`, a 1px specular edge, a neutral shadow and a subtle tint per module. A slow light sweep crosses only the Tonight panel.
- **Type:** Instrument Sans for the interface, IBM Plex Mono for figures, Instrument Serif for the date and empty-state display. No uppercase-tracked labels, no 700-weight headings.
- **Home:** a real masthead with the day as the large element; training as one rail; Tonight as the single warm action; habits as glass keys; the 2027 pulse as one colored ledger rather than four equal cards. Tonight stays first so its primary action is above the mobile dock.
- **Navigation:** 216px smoked-glass desktop rail with a hairline active marker; floating glass dock on mobile.
- **Color:** one neutral ramp, three text roles, one amber primary, and six toned measurement colors that each mark a row. No purple gradients, no gradient text, no glow behind content.
- **Motion:** one GSAP entrance on Home (datum line draws, blocks rise 14px), plus the ambient drift and one focal sheen. All suppressed under `prefers-reduced-motion`.

## References used

- [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky, CC BY 4.0 — audit order, spacing rhythm, copy restraint, anti-template rules.
- [impeccable](https://github.com/pbakaus/impeccable), Apache 2.0 — Operate-mode restraint, hierarchy, craft floor, verification.
- [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass), MIT — material rules: glass on floating chrome and focal panels, plain structure, one action per screen. The WebGL component engine was deliberately **not** installed; the glass is CSS `backdrop-filter` with a specular edge to keep the phone bundle small.
- GSAP 3 — the single Home entrance timeline.

The result is intentionally not a glass-everywhere or gradient-heavy interface. Color lives in the field and in the measurement rows; the chrome stays quiet so the numbers read.
