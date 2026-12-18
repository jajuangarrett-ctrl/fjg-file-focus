import { Notice, type App } from 'obsidian';

type OpenFile = (path: string) => void | Promise<void>;
type FolderNavigator = { openFolderNavigatorForFile?: (filePath: string, onOpenFile?: OpenFile) => boolean };
type PluginHost = App & { plugins?: { getPlugin?: (id: string) => FolderNavigator | undefined } };

export function openResultFolder(app: App, path: string, openFile: OpenFile): void {
  const navigator = (app as PluginHost).plugins?.getPlugin?.('fjg-note-navigator-toolbar');
  if (!navigator?.openFolderNavigatorForFile) {
    new Notice('Enable or update FJG Note Navigator Toolbar to browse this file’s folder.');
    return;
  }
  try {
    if (navigator.openFolderNavigatorForFile(path, openFile)) return;
    new Notice('The file’s folder could not be found. Refresh if the file moved.');
  } catch {
    new Notice('The file’s folder could not be opened.');
  }
}

/** Only bare Shift-click is reserved: preserve Cmd/Ctrl splits and Alt shortcuts. */
export function browseOnFileShiftClick(
  event: Pick<MouseEvent, 'type' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey' | 'preventDefault' | 'stopPropagation'>,
  app: App, path: string, openFile: OpenFile,
): boolean {
  if (event.type !== 'click' || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false;
  event.preventDefault();
  event.stopPropagation();
  openResultFolder(app, path, openFile);
  return true;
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
