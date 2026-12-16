import { fireEvent, render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Icon from './Icon.svelte';
import { pluginIconUrl, systemTypeIcon } from '../icons/pluginIcons';

describe('Icon', () => {
  it('renders the bundled plugin icon by name', () => {
    const { container } = render(Icon, { props: { name: 'proxmox' } });
    expect(container.querySelector('img')?.getAttribute('src')).toBe(pluginIconUrl('proxmox'));
  });

  it('prefers a served src over the bundled copy', () => {
    const { container } = render(Icon, { props: { name: 'proxmox', src: '/served/proxmox.svg' } });
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/served/proxmox.svg');
  });

  it('shows the neutral fallback for an unknown name', () => {
    const { container } = render(Icon, { props: { name: 'garage' } });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('[data-fallback="garage"]')).not.toBeNull();
  });

  it('falls back when the image fails to load', async () => {
    const { container } = render(Icon, { props: { src: '/missing.svg' } });
    const img = container.querySelector('img');
    if (!img) throw new Error('expected an image');
    await fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('systemTypeIcon', () => {
  it.each([
    ['unraid', 'unraid'],
    ['proxmox-ve', 'proxmox'],
    ['linux', 'penguin'],
    ['alpine', 'penguin'],
    ['macos', 'workstation'],
  ])('maps %s to the %s icon', (type, icon) => {
    expect(systemTypeIcon(type)).toBe(icon);
  });

  it.each(['proxmox-ve', 'linux', 'macos', 'alpine', 'unraid'])(
    'renders an image for the %s system type',
    type => {
      const { container } = render(Icon, { props: { name: type } });
      expect(container.querySelector('img')?.getAttribute('src')).toBe(
        pluginIconUrl(systemTypeIcon(type) ?? type),
      );
      expect(pluginIconUrl(type)).toBeDefined();
    },
  );

  it.each(['tailscale', 'garage'])('has no icon for %s yet', type => {
    expect(systemTypeIcon(type)).toBeUndefined();
  });
});
