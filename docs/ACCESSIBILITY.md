# Accessibility and inclusive game design contract

- Target WCAG 2.2 AA on the key flows: landing -> guest play -> quote -> report, lessons -> exercise and exams -> review.
- Fully keyboard-operable navigation, visible focus, sufficient hit-target sizes, text labels for all financial inputs, and actionable invalid states.
- Explicit signs and text for gains/losses and buy/sell; do not rely on red/green color alone.
- Chart has accessible text summary and tabular event data; dynamic order book changes do not overwhelm announcements.
- Respect reduced-motion, pause controls and screen-reader announcements. Animation speed must not change trading results.
- Provide text equivalents for visual/animated tutorial interactions and avoid mandatory drag gestures.
- Responsive UI allows chart and quote controls to stack without hiding risk exposure or order status.
- All player-facing content is English. Use consistent numeric input semantics independent from browser locale.
- Verify with keyboard-only and screen reader/manual accessibility checks; automated lint is not sufficient.
