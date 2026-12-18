import { Notice, type App } from 'obsidian';

type OpenFile = (path: string) => void | Promise<void>;
type FolderNavigator = { openFolderNavigatorForFile?: (filePath: string, onOpenFile?: OpenFile) => boolean };
type PluginHost = App & { plugins?: { getPlugin?: (id: string) => FolderNavigator | undefined } };

export function openResultFolder(app: App, path: string, openFile: OpenFile): void {
  const navigator = (app as PluginHost).plugins?.getPlugin?.('fjg-note-navigator-toolbar');
  if (!navigator?.openFolderNavigatorForFile) {
    new Notice('Enable or update FJG Note Navigator Toolbar to browse this result’s folder.');
    return;
  }
  try {
    if (navigator.openFolderNavigatorForFile(path, openFile)) return;
    new Notice('The result’s folder could not be found. Search again if the file moved.');
  } catch {
    new Notice('The result’s folder could not be opened.');
  }
}

/** Keep Shift+click exclusive; the adjacent explicit action also works on touch. */
export function mountResultFolderButton(parent: HTMLElement, target: HTMLElement, path: string,
  browse: (path: string) => void): HTMLButtonElement {
  target.setAttribute('title', path + ' · Shift-click to browse folder');
  const button = parent.createEl('button', {
    text: 'Folder',
    cls: 'fjg-vault-result-folder-button',
    attr: { type: 'button', title: 'Browse containing folder', 'aria-label': `Browse folder for ${path}`, 'data-ignore-swipe': 'true' },
  });
  button.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    browse(path);
  });
  return button;
}
