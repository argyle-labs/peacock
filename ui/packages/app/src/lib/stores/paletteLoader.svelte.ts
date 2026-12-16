import { openCommandPalette, toggleCommandPalette } from '$lib/stores/commandPalette.svelte';

type CommandPaletteModule = typeof import('$lib/components/CommandPalette.svelte');
type CommandPaletteComponent = CommandPaletteModule['default'];

class PaletteLoader {
  component = $state<CommandPaletteComponent | null>(null);
  private loading = false;

  async open() {
    await this.load();
    openCommandPalette();
  }

  async toggle() {
    await this.load();
    toggleCommandPalette();
  }

  private async load() {
    if (!this.component && !this.loading) {
      this.loading = true;
      try {
        const m = await import('$lib/components/CommandPalette.svelte');
        this.component = m.default;
      } finally {
        this.loading = false;
      }
    }
  }
}

export const paletteLoader = new PaletteLoader();
