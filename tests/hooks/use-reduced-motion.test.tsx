// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useMediaQuery } from '@/hooks/use-media-query';
import { ReducedMotionProvider, useReducedMotion } from '@/hooks/use-reduced-motion';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';

import { setMediaQuery } from '../components/dom-setup';

describe('useMediaQuery', () => {
  it('follows the media query as it changes', () => {
    const { result } = renderHook(() => useMediaQuery('(min-width: 820px)'));
    expect(result.current).toBe(false);
    act(() => setMediaQuery('(min-width: 820px)', true));
    expect(result.current).toBe(true);
  });
});

describe('useReducedMotion', () => {
  it('is off by default', () => {
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);
  });

  it('is on when the operating system prefers reduced motion', () => {
    setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, true);
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
  });

  it('is on when the in-app setting is on', () => {
    const { result } = renderHook(() => useReducedMotion(), {
      wrapper: ({ children }) => <ReducedMotionProvider value>{children}</ReducedMotionProvider>,
    });
    expect(result.current).toBe(true);
  });

  it('is on when the app layout marks the saved setting (data-reduce-motion)', () => {
    const mark = document.createElement('div');
    mark.setAttribute('data-reduce-motion', '');
    document.body.append(mark);
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
    mark.remove();
  });

  it('takes the setting as an argument too', () => {
    const { result } = renderHook(() => useReducedMotion(true));
    expect(result.current).toBe(true);
  });
});
