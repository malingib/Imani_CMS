/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BaseDialogContent, BaseDialogTitle } from './BaseDialog';

afterEach(() => cleanup());

describe('BaseDialog accessible naming', () => {
  it('associates each dialog with its own title when multiple dialogs are rendered', () => {
    render(
      <>
        <BaseDialogContent onClose={vi.fn()}>
          <BaseDialogTitle>First confirmation</BaseDialogTitle>
        </BaseDialogContent>
        <BaseDialogContent onClose={vi.fn()}>
          <BaseDialogTitle>Second confirmation</BaseDialogTitle>
        </BaseDialogContent>
      </>
    );

    const first = screen.getByRole('dialog', { name: 'First confirmation' });
    const second = screen.getByRole('dialog', { name: 'Second confirmation' });
    const firstTitleId = within(first).getByRole('heading').getAttribute('id');
    const secondTitleId = within(second).getByRole('heading').getAttribute('id');

    expect(firstTitleId).toBeTruthy();
    expect(secondTitleId).toBeTruthy();
    expect(firstTitleId).not.toBe(secondTitleId);
    expect(first.getAttribute('aria-labelledby')).toBe(firstTitleId);
    expect(second.getAttribute('aria-labelledby')).toBe(secondTitleId);
  });
});
