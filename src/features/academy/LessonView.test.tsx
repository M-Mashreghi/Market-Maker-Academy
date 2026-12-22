// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import glossary from '../../../content/glossary-terms.json';
import { buildAcademy, type Academy } from '../../content/academy';
import course from './fixtures/course-fixture.json';
import reading from './fixtures/lesson-L90.json';
import labLesson from './fixtures/lesson-L91.json';
import { LessonView } from './LessonView';
import { lessonScreen } from './screens';

afterEach(cleanup);

export function fixtureAcademy(): Academy {
  const a = buildAcademy({ course, glossary, lessons: { 'lesson-L90.json': reading, 'lesson-L91.json': labLesson }, questions: {} }, new Set(['S01']));
  if (!a.ok) throw new Error(a.problems.join('\n'));
  return a.value;
}

describe('LessonView', () => {
  it('renders a reading lesson: objectives, one section per block, formula variables and safe markup', () => {
    const academy = fixtureAcademy();
    const { container } = render(<LessonView academy={academy} lesson={academy.lessons[0] as never} />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['You will learn to', 'Introduction', 'Formula', 'Try it', 'Watch out']);
    const intro = screen.getByRole('region', { name: 'Introduction' });
    expect(within(intro).getByText('bold').tagName).toBe('STRONG');
    expect(within(intro).getByText('emphasis').tagName).toBe('EM');
    expect(within(intro).getByText('code').tagName).toBe('CODE');
    expect(within(intro).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['first item', 'second item']);
    expect(within(screen.getByRole('region', { name: 'Formula' })).getByText('distance between the quotes (ticks)')).toBeInTheDocument();
    expect(screen.getByText('Comparisons stay plain text: 1 < 2 and 3 > 2.')).toBeInTheDocument();
    expect(container.querySelector('b, script')).toBeNull();
  });

  it('renders a lab lesson through the same component, with custom section titles', () => {
    const academy = fixtureAcademy();
    render(<LessonView academy={academy} lesson={academy.lessons[1] as never} />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['You will learn to', 'A seeded market', 'Run the market']);
  });

  it('opens a glossary definition inline from a term link, by keyboard', async () => {
    const academy = fixtureAcademy();
    render(<LessonView academy={academy} lesson={academy.lessons[0] as never} />);
    const link = screen.getByRole('button', { name: 'spread' });
    expect(link).toHaveAttribute('aria-expanded', 'false');
    link.focus();
    await userEvent.keyboard('{Enter}');
    expect(link).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Spread: Ask minus bid/)).toBeVisible();
  });

  it('shows the shipped lesson by id and a not-found state for an unknown id', () => {
    expect(lessonScreen('L01').heading).toBe('Bid, Ask and Midprice');
    const missing = lessonScreen('L77');
    expect(missing.heading).toBe('Lesson not found');
    render(<>{missing.body}</>);
    expect(screen.getByRole('link', { name: 'Go to the Academy' })).toHaveAttribute('href', '#/learn');
  });

  it('refuses to render anything when content is invalid', () => {
    const shown = lessonScreen('L01', { ok: false, problems: ['lesson-L01.json: $.title: expected a string'] });
    render(<>{shown.body}</>);
    expect(screen.getByRole('alert')).toHaveTextContent('lesson-L01.json: $.title: expected a string');
  });
});
