import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import VoiceOrb from './VoiceOrb';

describe('VoiceOrb', () => {
  it('renders active class when listening', () => {
    const html = renderToStaticMarkup(<VoiceOrb listening speaking={false} loading={false} />);
    expect(html).toContain('voice-orb active');
  });

  it('renders base class when idle', () => {
    const html = renderToStaticMarkup(<VoiceOrb listening={false} speaking={false} loading={false} />);
    expect(html).toContain('voice-orb');
  });
});
