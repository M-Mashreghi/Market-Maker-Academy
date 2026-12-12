// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, Feedback, NumberInput, Panel } from './index';

afterEach(cleanup);

function SizeField({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <NumberInput label="Quote size" hint="Whole units, 1 to 100." value={value} min={1} max={100} onChange={setValue} />;
}

describe('Panel', () => {
  it('is a region named by its heading', () => {
    render(
      <Panel title="Inventory">
        <p>content</p>
      </Panel>,
    );
    expect(screen.getByRole('region', { name: 'Inventory' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Inventory' })).toBeInTheDocument();
  });

  it('supports a level-three heading', () => {
    render(<Panel title="Sub" level={3}>x</Panel>);
    expect(screen.getByRole('heading', { level: 3, name: 'Sub' })).toBeInTheDocument();
  });
});

describe('Button', () => {
  it('defaults to type="button" and reports clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Submit quote</Button>);
    const button = screen.getByRole('button', { name: 'Submit quote' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('ui-button--primary');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="secondary" disabled onClick={onClick}>
        Cancel
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('NumberInput', () => {
  it('has a programmatic label and hint and is valid when the value is in range', async () => {
    render(<SizeField />);
    const input = screen.getByRole('textbox', { name: 'Quote size' });
    expect(input).toHaveAccessibleDescription('Whole units, 1 to 100.');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    await userEvent.type(input, '25');
    await userEvent.tab();
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByText(/^Error:/)).not.toBeInTheDocument();
  });

  it('shows an actionable error after blur and links it to the input', async () => {
    render(<SizeField />);
    const input = screen.getByRole('textbox', { name: 'Quote size' });
    await userEvent.type(input, '2.5');
    expect(input).toHaveAttribute('aria-invalid', 'false'); // not before blur
    await userEvent.tab();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/Error: Use digits only.*Allowed: 1 to 100\./);
  });

  it('can force the error to show, e.g. after a submit attempt', () => {
    render(<NumberInput label="Bid" value="500" min={1} max={100} onChange={() => undefined} forceShowError />);
    expect(screen.getByText('Error: Out of range. Enter a whole number from 1 to 100.')).toBeInTheDocument();
  });
});

describe('Feedback', () => {
  it('labels the tone in text and uses a polite status for non-errors', () => {
    render(<Feedback tone="success">Quote accepted.</Feedback>);
    expect(screen.getByRole('status')).toHaveTextContent('Done: Quote accepted.');
  });

  it('uses an assertive alert for errors', () => {
    render(<Feedback tone="error">Quote rejected: bid must be below ask.</Feedback>);
    expect(screen.getByRole('alert')).toHaveTextContent('Error: Quote rejected: bid must be below ask.');
  });

  it.each([
    ['info', 'Note:'],
    ['warning', 'Warning:'],
  ] as const)('spells out the %s tone as %s', (tone, label) => {
    render(<Feedback tone={tone}>x</Feedback>);
    expect(screen.getByRole('status')).toHaveTextContent(label);
  });
});
