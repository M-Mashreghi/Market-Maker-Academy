/**
 * Sharing a finished run (TASK-6.5.4, 7.5). Everything is built from the
 * run's own local analytics; nothing is uploaded. Defaults share the least:
 * no seed or trade details unless the player ticks them, never a name,
 * account or device detail. Every summary says it is a local, unverified
 * personal result and not a ranking.
 */
import { PROJECT_NAME, SOURCE_URL } from '../../app/project';
import { money, signedMoney } from '../account/account';
import type { EquityPoint } from '../analytics/metrics';
import { challengeCode, challengeLink } from '../daily/challengeCode';
import { clockText } from '../market/series';
import type { GameMode } from '../play/modes';
import type { FinishedRun } from '../result/finishedRuns';

export const UNVERIFIED = 'Local, unverified personal result; not a ranking.';

export interface ShareOptions {
  /** A challenge link to the same market (it contains the seed). */
  readonly includeSeed: boolean;
  readonly includeDetails: boolean;
  /** A link to the project's source code. */
  readonly includeSource?: boolean;
  /** This page's address, for the challenge link. */
  readonly pageUrl?: string;
}

export function shareText(run: FinishedRun, mode: GameMode, options: ShareOptions): string {
  const r = run.result;
  const lines = [
    `${PROJECT_NAME}: ${mode.title} (scenario ${r.scenarioId} v${r.scenarioVersion}, engine ${r.engineVersion}).`,
    `Result: ${signedMoney(r.valuation.pnlMinor)} with ${r.fillCount} ${r.fillCount === 1 ? 'fill' : 'fills'}.`,
  ];
  if (options.includeDetails) lines.push(`Ended at ${clockText(r.endedAtMs)} holding ${r.finalPortfolio.position} units; fees ${money(r.totalFeesMinor)}.`);
  if (options.includeSeed) lines.push(`Play the same market (seed ${r.seed}): ${challengeLink(options.pageUrl ?? '', challengeCode(mode.id, r.scenarioVersion, r.seed))}`);
  lines.push(UNVERIFIED);
  if (options.includeSource === true) lines.push(`Free and open source: ${SOURCE_URL}`);
  return lines.join('\n');
}

const escapeXml = (t: string) => t.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] ?? c);

/**
 * A standalone SVG summary card (600 x 315) of the same facts as the text,
 * with the equity path as a line. Plain SVG with fixed light colors, a title
 * and a description, so it reads the same anywhere it is opened.
 */
export function summaryCardSvg(run: FinishedRun, mode: GameMode, curve: readonly EquityPoint[], options: ShareOptions): string {
  const r = run.result;
  const W = 600;
  const H = 315;
  const plot = { x: 32, y: 150, w: 536, h: 90 };
  const values = curve.map((p) => p.equityMinor);
  const lo = Math.min(...values, 0);
  const hi = Math.max(...values, 1);
  const end = Math.max(1, r.endedAtMs);
  const path = curve.map((p, i) => `${i === 0 ? 'M' : 'L'}${(plot.x + (p.at / end) * plot.w).toFixed(1)} ${(plot.y + plot.h - ((p.equityMinor - lo) / Math.max(1, hi - lo)) * plot.h).toFixed(1)}`).join('');
  const lines = [
    `${mode.title}: ${signedMoney(r.valuation.pnlMinor)} with ${r.fillCount} ${r.fillCount === 1 ? 'fill' : 'fills'}`,
    options.includeDetails ? `Ended at ${clockText(r.endedAtMs)}, holding ${r.finalPortfolio.position} units, fees ${money(r.totalFeesMinor)}` : `Scenario ${r.scenarioId} v${r.scenarioVersion}, engine ${r.engineVersion}`,
    options.includeSeed ? `Seed ${r.seed}` : '',
  ].filter((l) => l !== '');
  const desc = `${lines.join('. ')}. ${UNVERIFIED}`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">`,
    `<title id="t">${escapeXml(`${PROJECT_NAME} run summary`)}</title>`,
    `<desc id="d">${escapeXml(desc)}</desc>`,
    `<rect width="${W}" height="${H}" fill="#ffffff"/>`,
    `<text x="32" y="48" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#111827">${escapeXml(PROJECT_NAME)}</text>`,
    ...lines.map((l, i) => `<text x="32" y="${84 + i * 24}" font-family="system-ui, sans-serif" font-size="${i === 0 ? 18 : 14}" fill="${i === 0 ? '#111827' : '#4b5563'}">${escapeXml(l)}</text>`),
    `<line x1="${plot.x}" x2="${plot.x + plot.w}" y1="${plot.y + plot.h}" y2="${plot.y + plot.h}" stroke="#d1d5db"/>`,
    curve.length > 1 ? `<path d="${path}" fill="none" stroke="#1d4ed8" stroke-width="2"/>` : '',
    `<text x="32" y="${plot.y + plot.h + 18}" font-family="system-ui, sans-serif" font-size="12" fill="#4b5563">Equity over the session</text>`,
    `<text x="32" y="${H - 24}" font-family="system-ui, sans-serif" font-size="13" fill="#4b5563">${escapeXml(UNVERIFIED)}</text>`,
    '</svg>',
  ].join('');
}
