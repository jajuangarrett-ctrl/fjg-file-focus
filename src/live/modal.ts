import { mountChatControls, mountCopyAnswer } from "./chat-controls";
import { mountSpokenReplies } from "./spoken-replies";
import { OBJECTIVE_CARD_VIEW, objectiveCardFor, type OpenedVaultResult } from './objective-card';
import { ItemView, Modal, TFile, type App, type WorkspaceLeaf } from 'obsidian';
import type FileTreeAlternativePlugin from '../main';
import { VaultLiveSession, type LiveState } from './session';
import { VaultLiveTools, type GroundedAnswer, type VaultConversationMode, type VaultPort, type VaultSearchRequest, type VaultSearchResult } from './vault-tools';
import { mountResultFolderButton, openResultFolder } from './result-folder';
import { VaultSearchResultsList, VaultSearchResultsModal } from './search-results';
import { DesktopVoiceNotePane, hasDesktopVoiceFileView, SupersededVoiceNavigation, UnsupportedVoiceNote, VAULT_VOICE_VIEW_TYPE } from './desktop-workspace';

class VaultVoicePanel {
  private session?: VaultLiveSession;
  private closed = false;
  private muted = false;
  private status!: HTMLElement;
  private coverage!: HTMLElement;
  private transcript!: HTMLElement;
  private saved!: HTMLElement;
  private sources!: HTMLElement;
  private stopSpokenReplies?: () => void;
  private pendingText = '';
  private backendBusy = false;
  private textInput!: HTMLTextAreaElement;
  private sendButton!: HTMLButtonElement;
  private audio!: HTMLAudioElement;
  private startButton!: HTMLButtonElement;
  private muteButton!: HTMLButtonElement;
  private endButton!: HTMLButtonElement;
  private expandButton!: HTMLButtonElement;
  private sourcePaths = new Set<string>();
  private resultsModal?: VaultSearchResultsModal;
  private inlineResults?: VaultSearchResultsList;
  private resultsHost?: HTMLElement;
  private mode: VaultConversationMode = 'find';
  private modeButtons: Array<[VaultConversationMode, HTMLButtonElement]> = [];
  private modeHelp!: HTMLElement;
  private lastSpeaker = '';
  private lastText?: HTMLElement;
  constructor(private app: App, private plugin: FileTreeAlternativePlugin,
    private voiceSelection: { folder: string; note: string },
    private openNote: (file: TFile) => Promise<OpenedVaultResult>,
    private collapse?: (compact: boolean) => void) {}

  mount(root: HTMLElement): void {
    const selector = root.createDiv({ cls: 'fjg-vault-live-mode', attr: { role: 'group', 'aria-label': 'Talk to Vault mode' } });
    for (const [mode, title] of [['find', 'Find files'], ['answer', 'Answer with sources']] as const) {
      const button = selector.createEl('button', { text: title, attr: { type: 'button', 'data-ignore-swipe': 'true' } });
      button.addEventListener('click', () => {
        if (button.disabled || this.mode === mode) return;
        this.mode = mode;
        this.resultsModal?.close(); this.inlineResults = undefined; this.resultsHost?.empty();
        this.sources.empty(); this.sourcePaths.clear();
        this.coverage.setText('');
        this.paintMode(false);
      });
      this.modeButtons.push([mode, button]);
    }
    this.modeHelp = root.createEl('p', { cls: 'fjg-vault-live-caption fjg-vault-live-mode-help' });
    this.paintMode(false);
    root.createEl('p', { cls: 'fjg-vault-live-caption', text: 'Starting voice or sending text shares your messages and relevant note excerpts with OpenAI. Typing keeps the microphone off unless you turn it on. Uses your saved API key.' });
    const { actions: chatActions, status, controls } = mountChatControls(root, 'fjg-vault-live-status', "fjg-vault-live-controls", 'Microphone off — press Start conversation');
    this.status = status;
    this.coverage = root.createEl('p', { cls: 'fjg-vault-live-coverage', attr: { role: 'status' } });
    this.startButton = controls.createEl('button', { text: 'Start conversation', cls: 'mod-cta' });
    this.startButton.addEventListener('click', () => void this.start());
    this.muteButton = controls.createEl('button', { text: 'Mute microphone', attr: { 'aria-pressed': 'false' } });
    this.muteButton.disabled = true;
    this.muteButton.addEventListener('click', () => {
      if (this.session?.isTextOnly) { void this.session.enableMicrophone(); return; }
      this.muted = !this.muted; this.session?.mute(this.muted);
      this.muteButton.setText(this.muted ? 'Unmute microphone' : 'Mute microphone');
      this.muteButton.setAttribute('aria-pressed', String(this.muted));
      this.status.setText(this.muted ? 'Microphone muted' : 'Ready — start speaking');
    });
    this.endButton = controls.createEl('button', { text: 'End conversation' });
    this.endButton.disabled = true; this.endButton.addEventListener('click', () => this.session?.end());
    if (this.collapse) {
      this.expandButton = controls.createEl('button', { text: 'Expand conversation', cls: 'fjg-vault-live-expand' });
      this.expandButton.addEventListener('click', () => this.collapse?.(false));
    }
    this.audio = root.createEl('audio', { attr: { controls: '', autoplay: '', playsinline: '', 'aria-label': 'Assistant voice playback' } });
    this.stopSpokenReplies = mountSpokenReplies(controls.createEl('button', { text: 'Speak replies', type: 'button' }), this.audio, true);
    const type = chatActions.createEl('button', { text: 'Type a message', type: 'button', attr: { 'aria-expanded': 'false' } });
    const composer = root.createEl('form', { cls: 'fjg-vault-live-composer' });
    composer.hidden = true;
    const label = composer.createEl('label', { text: 'Message to your vault assistant' });
    this.textInput = label.createEl('textarea', { placeholder: 'Type your question or request…', attr: { 'aria-label': 'Message to your vault assistant', rows: '2', maxlength: '8000', enterkeyhint: 'send', autocapitalize: 'none' } });
    this.sendButton = composer.createEl('button', { text: 'Send message', type: 'submit', cls: 'mod-cta' });
    type.addEventListener('click', () => {
      composer.hidden = !composer.hidden;
      type.setAttribute('aria-expanded', String(!composer.hidden));
      if (composer.hidden) this.textInput.blur(); else this.textInput.focus();
    });
    const submit = (event: Event) => { event.preventDefault(); void this.submitText(); };
    composer.addEventListener('submit', submit);
    this.sendButton.addEventListener('click', submit);
    this.textInput.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) submit(event);
    });
    this.transcript = root.createDiv({ cls: 'fjg-vault-live-transcript', attr: { role: 'log', 'aria-label': 'Conversation', 'aria-live': 'polite' } });
    this.transcript.createEl('p', { cls: 'fjg-vault-live-caption', text: 'Try: “Find my notes about summer planning” or “Add this thought to my meeting note.”' });
    if (!this.collapse) this.resultsHost = root.createDiv({ cls: 'fjg-vault-live-inline-results' });
    this.sources = root.createDiv({ cls: 'fjg-vault-live-sources', attr: { 'aria-label': 'Source notes' } });
    this.saved = root.createDiv({ cls: 'fjg-vault-live-saved', attr: { role: 'log', 'aria-label': 'Saved changes', 'aria-live': 'polite' } });
  }
  private file(path: string): TFile {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) throw new Error('The note no longer exists.');
    return file;
  }
  private async submitText(): Promise<void> {
    if (this.closed || this.sendButton.disabled) return;
    const text = this.textInput.value.trim();
    if (!text) { this.status.setText('Type a message first.'); this.textInput.focus(); return; }
    if (this.session?.active) this.sendText(text);
    else { this.pendingText = text; await this.start(true); }
  }
  private sendText(text: string): void {
    try {
      this.lastText = undefined;
      this.session!.sendText(text);
      if (this.textInput.value.trim() === text) this.textInput.value = '';
    } catch (error) { this.status.setText(error instanceof Error ? error.message : 'Could not send the message.'); }
  }
  private refreshSend(): void {
    const state = this.status.dataset.state;
    this.sendButton.disabled = state === 'connecting' || state === 'ending' || this.backendBusy;
  }
  async start(textOnly = false): Promise<void> {
    if (this.closed || this.startButton.disabled) return;
    this.startButton.disabled = true; this.session?.dispose(); this.muted = false; this.backendBusy = false;
    this.inlineResults = undefined; this.resultsHost?.empty();
    this.muteButton.setText('Mute microphone'); this.muteButton.setAttribute('aria-pressed', 'false');
    this.lastSpeaker = ''; this.lastText = undefined;
    const port: VaultPort = {
      files: () => this.app.vault.getFiles().map((file) => ({ path: file.path, size: file.stat.size })),
      read: (path) => this.app.vault.read(this.file(path)),
      process: async (path, change) => {
        if (typeof this.app.vault.process !== 'function') throw new Error('Update Obsidian to use atomic note edits.');
        await this.app.vault.process(this.file(path), change);
      },
      create: async (path, content) => { await this.app.vault.create(path, content); },
      exists: (path) => !!this.app.vault.getAbstractFileByPath(path),
      open: (path) => this.showNote(path)
    };
    let session: VaultLiveSession;
    const tools = new VaultLiveTools(port, () => !this.closed && session.active, (path, message) => {
      if (!this.closed) this.saved.createEl('p', { text: `${message}: ${path}` });
    }, (path) => this.addSource(path), (result, request) => {
      if (this.closed) return;
      this.coverage.setText(result.coverage);
      if (this.mode === 'find') this.showResults(result, request, session, tools);
    }, this.mode, answer => this.renderGroundedAnswer(answer));
    session = new VaultLiveSession(this.audio, {
      state: (state, message) => this.setState(state, message),
      busy: busy => { this.backendBusy = busy; if (!this.closed) this.refreshSend(); },
      question: () => tools.beginQuestion(),
      transcript: (speaker, delta) => this.addTranscript(speaker, delta),
      execute: (name, args) => tools.execute(name, args)
    }, this.mode);
    this.session = session; this.setState('connecting', textOnly ? 'Connecting for typed messages… Microphone off.' : 'Connecting… Please wait before speaking.');
    if (textOnly) session.prepareTextInput();
    try {
      const key = await this.plugin.resolveVoiceApiKey();
      if (this.closed || this.session !== session) return;
      const context = JSON.stringify({ vault: this.app.vault.getName(), local_date: new Date().toLocaleDateString('en-CA'),
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone, selected_folder: this.voiceSelection.folder,
        selected_note: this.voiceSelection.note || this.app.workspace.getActiveFile()?.path || '', search_scope: 'Entire vault unless the user requests a folder' });
      await session.start(key, this.plugin.settings.liveBackendModel, context, textOnly, {
        model: this.plugin.settings.liveAnswerBackendModel,
        reasoning: this.plugin.settings.liveAnswerReasoning,
      }, this.plugin.settings.liveFindReasoning);
    } catch { session.dispose(); this.setState('error', 'Could not load the saved OpenAI key. Check File Focus voice settings.'); }
  }
  private showResults(result: VaultSearchResult, request: VaultSearchRequest, session: VaultLiveSession, tools: VaultLiveTools): void {
    if (this.closed || this.session !== session) return;
    const choose = async (path: string) => {
      const opened = await this.showNote(path);
      if (!this.closed && this.session === session) { this.addSource(path); session.selectedNote(path); }
      return opened;
    };
    const browse = (path: string) => {
      if (this.closed || this.session !== session) return;
      openResultFolder(this.app, path, async (selected) => {
        if (this.closed || this.session !== session) return;
        await choose(selected);
      });
    };
    const more = async (next: VaultSearchRequest) => { await tools.execute('search_vault', JSON.stringify(next)); };
    if (this.resultsHost) {
      if (this.inlineResults) this.inlineResults.update(result, request);
      else this.inlineResults = new VaultSearchResultsList(this.resultsHost, result, request, choose, more, true, browse);
      return;
    }
    if (this.resultsModal) { this.resultsModal.update(result, request); return; }
    if (result.matches.length < 2) return;
    this.resultsModal = new VaultSearchResultsModal(this.app, result, request, choose, more, () => { this.resultsModal = undefined; }, browse);
    this.resultsModal.open();
  }

  close(dispose = false): void {
    if (this.closed) return;
    this.closed = true; this.stopSpokenReplies?.(); this.resultsModal?.close(); this.session?.end();
    if (dispose) this.session?.dispose();
  }
  private setState(state: LiveState, message: string): void {
    if (this.closed) return;
    this.status.setText(message); this.status.dataset.state = state;
    this.startButton.setText(state === "connecting" ? "Connecting…" : state === "connected" ? "Conversation active" : "Start conversation");
    this.status.setAttribute("aria-busy", String(state === "connecting"));
    this.startButton.disabled = ['connecting', 'connected', 'ending'].includes(state);
    this.paintMode(this.startButton.disabled);
    this.muteButton.disabled = state !== 'connected'; this.endButton.disabled = !['connecting', 'connected'].includes(state);
    this.muteButton.setText(this.session?.isTextOnly ? 'Turn on microphone' : this.muted ? 'Unmute microphone' : 'Mute microphone');
    if (state === 'connected' && this.pendingText) {
      const text = this.pendingText; this.pendingText = ''; this.sendText(text);
    }
    if (state === 'error' || state === 'ended') { this.pendingText = ''; this.backendBusy = false; }
    this.refreshSend();
  }
  private paintMode(locked: boolean): void {
    for (const [key, button] of this.modeButtons) {
      button.setAttribute('aria-pressed', String(this.mode === key));
      button.disabled = locked;
    }
    const description = this.mode === 'answer'
      ? 'Read-only. Get an answer with clickable quotes from your notes. Only you can open a source.'
      : 'Find and open matching files, or request an edit.';
    this.modeHelp.setText(locked ? description + ' End the conversation to change modes.' : description);
  }

  private renderGroundedAnswer(result: GroundedAnswer): void {
    if (this.closed || this.mode !== 'answer') return;
    const card = this.transcript.createEl('section', { cls: 'fjg-vault-live-grounded-answer', attr: { 'aria-label': result.sources.length ? 'Answer with sources' : 'Not enough evidence' } });
    const head = card.createDiv({ cls: 'fjg-chat-answer-heading' });
    head.createEl('strong', { text: result.sources.length ? 'Answer with sources' : 'Not enough evidence' });
    if (result.answer.trim()) mountCopyAnswer(head, result.answer, result.sources.map(({ path, quote }) => ({ label: path, quote })));
    card.createEl('p', { text: result.answer, cls: 'fjg-vault-live-answer-text' });
    if (result.sources.length) {
      const sources = card.createEl('ol', { cls: 'fjg-vault-live-citations', attr: { 'aria-label': 'Cited sources' } });
      for (const { path, quote } of result.sources) {
        const item = sources.createEl('li');
        const row = item.createDiv({ cls: 'fjg-vault-result-actions' });
        const source = row.createEl('button', { text: path.split('/').pop() || path,
          attr: { type: 'button', title: path, 'aria-label': `Open cited source ${path}`, 'data-ignore-swipe': 'true' } });
        this.bindSourceNavigation(row, source, path, 'The cited source could not be opened.');
        item.createEl('span', { text: path, cls: 'fjg-vault-live-citation-path' });
        item.createEl('blockquote', { text: quote });
      }
    }
    this.lastSpeaker = ''; this.lastText = undefined;
    while (this.transcript.children.length > 80) this.transcript.firstElementChild?.remove();
    this.transcript.scrollTop = this.transcript.scrollHeight;
  }

  private addSource(path: string): void {
    if (this.closed || this.sourcePaths.has(path)) return;
    this.sourcePaths.add(path);
    const row = this.sources.createDiv({ cls: 'fjg-vault-result-actions' });
    const button = row.createEl('button', { text: path.split('/').pop() || path,
      attr: { type: 'button', title: path, 'aria-label': `Open source ${path}`, 'data-ignore-swipe': 'true' } });
    this.bindSourceNavigation(row, button, path, 'The source note could not be opened.');
  }
  private bindSourceNavigation(row: HTMLElement, source: HTMLButtonElement, path: string, message: string): void {
    const open = (selected: string) => this.showNote(selected)
      .then(() => { if (!this.closed) this.session?.selectedNote(selected); })
      .catch(error => { if (!this.closed && !(error instanceof SupersededVoiceNavigation)) this.status.setText(message); });
    const browse = () => {
      if (!this.closed) openResultFolder(this.app, path, open);
    };
    source.addEventListener('click', event => {
      if (event.shiftKey) { event.preventDefault(); event.stopPropagation(); browse(); return; }
      void open(path);
    });
    mountResultFolderButton(row, source, path, browse);
  }
  private async showNote(path: string): Promise<OpenedVaultResult> {
    if (this.closed) throw new SupersededVoiceNavigation();
    const opened = await this.openNote(this.file(path));
    if (this.closed) throw new SupersededVoiceNavigation();
    this.voiceSelection.note = path;
    return opened;
  }
  private addTranscript(speaker: string, delta: string): void {
    if (this.closed || (this.mode === 'answer' && speaker === 'Assistant')) return;
    if (!this.lastText || speaker !== this.lastSpeaker) {
      const line = this.transcript.createEl('p'); line.createEl('strong', { text: `${speaker}: ` });
      this.lastText = line.createSpan(); this.lastSpeaker = speaker;
    }
    this.lastText.appendText(delta);
    while (this.transcript.children.length > 80) this.transcript.firstElementChild?.remove();
    this.transcript.scrollTop = this.transcript.scrollHeight;
  }
}

/** Mobile retains its existing modal handoff and search chooser. */
export class VaultVoiceModal extends Modal {
  private panel?: VaultVoicePanel;
  constructor(app: App, private plugin: FileTreeAlternativePlugin, private selection: { folder: string; note: string }, private release: () => void) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText('Talk to your vault');
    this.modalEl.addClass('fjg-vault-live-modal');
    this.panel = new VaultVoicePanel(this.app, this.plugin, this.selection, async (file) => {
      const workspace = this.app.workspace;
      const objective = objectiveCardFor(this.app, file);
      const existing = objective
        ? workspace.getLeavesOfType(OBJECTIVE_CARD_VIEW).find(leaf => leaf.getViewState().state?.objectiveId === objective.id)
        : workspace.getLeavesOfType('markdown').find(leaf => leaf.getViewState().state?.file === file.path);
      const leaf = existing || workspace.getLeaf('tab');
      if (objective) await objective.open(leaf);
      else {
        await leaf.openFile(file);
        if (file.parent) await this.plugin.revealFolderPath(file.parent.path);
      }
      await workspace.revealLeaf(leaf);
      this.setCompact(true);
      return objective ? "objective" : "note";
    }, (compact) => this.setCompact(compact));
    this.panel.mount(this.contentEl);
  }

  onClose(): void { this.panel?.close(); this.release(); }
  shutdown(): void { this.panel?.close(true); this.close(); }
  private setCompact(compact: boolean): void {
    this.modalEl.classList.toggle('is-compact', compact);
    this.modalEl.closest('.modal-container')?.classList.toggle('fjg-vault-live-compact-host', compact);
  }
}

/** Desktop is a native root ItemView, independent of the real note container. */
export class VaultVoiceView extends ItemView {
  private panel?: VaultVoicePanel;
  private notePane?: DesktopVoiceNotePane;
  constructor(leaf: WorkspaceLeaf, private plugin: FileTreeAlternativePlugin, private release: (leaf: WorkspaceLeaf) => void) { super(leaf); }

  getViewType(): string { return VAULT_VOICE_VIEW_TYPE; }
  getDisplayText(): string { return 'Talk to your vault'; }
  getIcon(): string { return 'mic'; }

  attachConversation(anchor: WorkspaceLeaf, selection: { folder: string; note: string }): void {
    if (this.panel) return;
    this.contentEl.empty();
    this.contentEl.addClass('fjg-vault-live-pane');
    const title = this.contentEl.createDiv({ cls: 'fjg-vault-live-pane-title' });
    title.createEl('h2', { text: 'Talk to your vault' });
    title.createEl('button', { text: 'Close chat' }).addEventListener('click', () => this.leaf.detach());
    const notePane = this.notePane = new DesktopVoiceNotePane(this.app.workspace, this.leaf, anchor);
    this.panel = new VaultVoicePanel(this.app, this.plugin, selection, (file) => {
      if (!hasDesktopVoiceFileView(this.app, file)) return Promise.reject(new UnsupportedVoiceNote());
      return notePane.open(file, path => this.app.vault.getAbstractFileByPath(path) === file, () => objectiveCardFor(this.app, file));
    });
    this.panel.mount(this.contentEl);
  }

  async onOpen(): Promise<void> {
    // A restored workspace never restarts a conversation or its microphone.
    this.contentEl.createEl('p', { text: 'Run Talk to Your Vault to start a new conversation.' });
  }

  async onClose(): Promise<void> {
    this.endConversation();
    this.release(this.leaf);
  }

  shutdown(): void { this.endConversation(true); this.leaf.detach(); }

  private endConversation(dispose = false): void {
    this.notePane?.close(); this.notePane = undefined;
    this.panel?.close(dispose); this.panel = undefined;
    this.contentEl.empty();
    this.contentEl.removeClass('fjg-vault-live-pane');
  }
}
