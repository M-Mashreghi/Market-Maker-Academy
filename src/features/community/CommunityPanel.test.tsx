// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../../../content/templates/community-scenario.json';
import { findMode } from '../play/modes';
import { CommunityPanel } from './CommunityPanel';

afterEach(cleanup);
const fileOf = (text: string) => new File([text], 'scenario.json', { type: 'application/json' });
const bytes = (n: number) => new Uint8Array(n).fill(7);

describe('community scenarios panel (TASK-7.4)', () => {
  it('shows a review first, and makes the scenario playable only after confirmation (7.4.4)', async () => {
    const user = userEvent.setup();
    const go = vi.fn();
    render(<CommunityPanel randomBytes={bytes} go={go} />);
    const scenario = { ...template, modeId: 'reviewed', id: 'S91', title: 'Reviewed Market' };
    await user.upload(screen.getByLabelText(/Scenario file/), fileOf(JSON.stringify(scenario)));
    const review = await screen.findByRole('region', { name: 'Review before playing: Reviewed Market' });
    expect(within(review).getByText(/written by someone else and has not been reviewed/)).toBeInTheDocument();
    expect(within(review).getByText(/Session of 120 seconds of market time/)).toBeInTheDocument();
    expect(findMode('reviewed')).toBeUndefined();
    await user.click(within(review).getByRole('button', { name: 'Discard' }));
    expect(screen.queryByRole('region', { name: /Review before playing/ })).toBeNull();
    expect(findMode('reviewed')).toBeUndefined();
    await user.upload(screen.getByLabelText(/Scenario file/), fileOf(JSON.stringify(scenario)));
    await user.click(await screen.findByRole('button', { name: 'Play this scenario' }));
    expect(findMode('reviewed')?.title).toBe('Reviewed Market');
    expect(go).toHaveBeenCalledWith(expect.stringMatching(/^#\/play\/reviewed-[0-9a-f]+$/));
  });

  it('lists the reasons a file is refused, and offers the template (7.4.3, 7.4.5)', async () => {
    const user = userEvent.setup();
    const download = vi.fn();
    render(<CommunityPanel download={download} />);
    await user.upload(screen.getByLabelText(/Scenario file/), fileOf(JSON.stringify({ ...template, summary: 'Go to https://example.invalid for more.' })));
    expect(await screen.findByText(/text may not contain links, scripts or markup/)).toBeInTheDocument();
    const big = fileOf('x');
    Object.defineProperty(big, 'size', { value: 40_000 });
    await user.upload(screen.getByLabelText(/Scenario file/), big);
    expect(await screen.findByText(/larger than 32 KB/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Download the scenario template' }));
    expect(download).toHaveBeenCalledWith('community-scenario-template.json', `${JSON.stringify(template, null, 2)}\n`);
  });
});
