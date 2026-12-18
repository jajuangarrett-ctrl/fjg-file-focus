import { TFile } from 'obsidian';
import FileFocusPlugin from '../../src/main';
import { VaultLiveTools, type VaultPort } from '../../src/live/vault-tools';
import { liveRequest } from '../../src/live/session';
import { VaultVoiceView } from '../../src/live/modal';
import { VAULT_VOICE_VIEW_TYPE } from '../../src/live/desktop-workspace';

const w = window as any;
w.notices = []; w.modals = [];
w.syntheticVoiceRequests = [];
w.installSyntheticVoiceTransport = () => {
  const tracks = [{ stop() {} }];
  const fakeStream = { getTracks: () => tracks, getAudioTracks: () => tracks };
  w.AudioContext = class {
    state = 'running';
    createMediaStreamDestination() { return { stream: fakeStream }; }
    createOscillator() { return { connect() {}, start() {}, stop() {} }; }
    createGain() { return { gain: { value: 1 }, connect() {} }; }
    async resume() {}
    async close() {}
  };
  w.RTCPeerConnection = class {
    iceGatheringState = 'complete';
    localDescription = { sdp: 'fixture-sdp' };
    addEventListener() {}
    createDataChannel() { return { addEventListener() {}, close() {} }; }
    addTrack() {}
    async createOffer() { return {}; }
    async setLocalDescription() {}
    close() {}
  };
};
const stage = document.getElementById('workspace')!;
type Group = { node: HTMLElement; leaves: Leaf[]; shown?: Leaf };
const group = (): Group => ({ node: document.createElement('section'), leaves: [] });
const right = group(), sidebar = group();
stage.append(sidebar.node, right.node); sidebar.node.className = 'sidebar';
const app = {} as any;
const root = {}, side = {};
let active: Leaf, recent: Leaf;
let id = 0, inFlight = '', hold: string | undefined, release: (() => void) | undefined;
const files = new Map<string, TFile>();
const objectivePath = 'Objectives/Review - Objective.md';
const sameName = 'Notes/Review - Objective.md';
const notes = [objectivePath, sameName, 'Original.md', 'Pinned.md', 'A.md', 'B.md', 'Unsupported.bin'];
for (const path of notes) {
  const f = new TFile();
  f.name = path; f.path = path; f.extension = path.split('.').pop()!;
  files.set(path, f);
}
const requests: string[] = [], selectedPaths: string[] = [];
let ends = 0, disposes = 0, launches = 0;
class Leaf {
  id = ++id;
  body = document.createElement('article');
  view: any = {};
  type = 'empty';
  path = '';
  pinned = false;
  objectiveId = '';
  app = app;
  constructor(public parent: Group, public main: boolean) {
    parent.leaves.push(this);
    this.body.dataset.leaf = String(this.id);
    parent.node.append(this.body);
    this.render();
  }
  getRoot() { return this.main ? root : side; }
  getViewState() { return { type: this.type, state: { file: this.path, objectiveId: this.objectiveId }, pinned: this.pinned }; }
  async setViewState(state: any) {
    this.type = state.type;
    if (state.type === 'fjg-task-manager-objective-card') {
      this.path = ''; this.objectiveId = state.state.objectiveId;
      this.body.textContent = 'Objective card: Review';
    }
    if (this.type === VAULT_VOICE_VIEW_TYPE) {
      this.view = new VaultVoiceView(this as any, plugin, (closed: any) => {
        if ((plugin as any).desktopVoiceLeaf === closed) (plugin as any).desktopVoiceLeaf = null;
      });
      await this.view.onOpen();
      launches++;
    }
  }
  async openFile(file: TFile) {
    inFlight = file.path; requests.push(file.path);
    if (hold === file.path) {
      hold = undefined;
      await new Promise<void>(resolve => { release = resolve; });
    }
    inFlight = '';
    this.path = file.path; this.objectiveId = ''; this.type = 'markdown'; this.render();
  }
  detach() {
    this.view.onClose?.();
    this.parent.leaves = this.parent.leaves.filter(leaf => leaf !== this);
    this.body.remove();
    if (!this.parent.leaves.length) this.parent.node.remove();
    else if (this.parent.shown === this) show(this.parent.leaves[0]);
    if (active === this) active = recent = right.shown!;
  }
  render() { this.body.textContent = this.path ? 'Native note: ' + this.path : ''; }
}
function all() {
  return [...stage.querySelectorAll('section')].flatMap(node => (node as any).group?.leaves ?? []) as Leaf[];
}
function show(leaf: Leaf) {
  leaf.parent.shown = leaf;
  for (const item of leaf.parent.leaves) item.body.hidden = item !== leaf;
}
(right.node as any).group = right; (sidebar.node as any).group = sidebar;
const sidebarLeaf = new Leaf(sidebar, false); sidebarLeaf.type = 'fjg-file-focus-view';
sidebarLeaf.body.textContent = 'File Focus sidebar';
const origin = new Leaf(right, true); origin.type = 'markdown'; origin.path = 'Original.md'; origin.render();
const pinned = new Leaf(right, true); pinned.type = 'markdown'; pinned.path = 'Pinned.md'; pinned.pinned = true; pinned.render();
recent = origin; active = sidebarLeaf; show(origin); show(sidebarLeaf);
app.workspace = {
  rootSplit: root,
  get activeLeaf() { return active; },
  getMostRecentLeaf() { return recent; },
  iterateRootLeaves(handler: (leaf: Leaf) => void) { all().filter(leaf => leaf.main).forEach(handler); },
  iterateAllLeaves(handler: (leaf: Leaf) => void) { all().forEach(handler); },
  detachLeavesOfType(type: string) { all().filter(leaf => leaf.type === type).forEach(leaf => leaf.detach()); },
  createLeafBySplit(anchor: Leaf, direction: string, before: boolean) {
    if (!anchor.main || direction !== 'vertical') throw new Error('The split must be in the central workspace.');
    const lane = group();
    (lane.node as any).group = lane;
    if (before) anchor.parent.node.before(lane.node); else anchor.parent.node.after(lane.node);
    const leaf = new Leaf(lane, true); active = leaf; show(leaf); return leaf;
  },
  getLeaf() {
    if (active.type === 'empty') return active;
    const leaf = new Leaf(active.parent, active.main);
    return leaf;
  },
  setActiveLeaf(leaf: Leaf) { active = leaf; if (leaf.main) recent = leaf; },
  async revealLeaf(leaf: Leaf) { show(leaf); },
};
let objectiveManagerEnabled = true;
let navigatorEnabled = true;
const folderRequests: string[] = [];
let openFolderFile: ((path: string) => void | Promise<void>) | undefined;
app.plugins = { getPlugin: (id: string) => id === 'fjg-task-manager' && objectiveManagerEnabled ? {
  resolveVoiceObjective: (file: TFile) => file === files.get(objectivePath) ? 'objective-1' : undefined,
  showVoiceObjective: (leaf: Leaf, objectiveId: string) => leaf.setViewState({ type: 'fjg-task-manager-objective-card', state: { objectiveId } }),
} : id === 'fjg-note-navigator-toolbar' && navigatorEnabled ? {
  openFolderNavigatorForFile(path: string, onOpen: typeof openFolderFile) {
    folderRequests.push(path);
    openFolderFile = onOpen;
    return files.has(path);
  },
} : undefined };
app.vault = { getName: () => 'Fixture Vault', getAbstractFileByPath: (path: string) => files.get(path) };
app.viewRegistry = { getTypeByExtension: (ext: string) => ext === 'md' ? 'markdown' : undefined };
const plugin = new FileFocusPlugin(app, {} as any);
const launch = () => plugin.openVaultVoice();
document.getElementById('sidebar-launch')!.addEventListener('click', () => { active = sidebarLeaf; launch(); });
document.getElementById('command-launch')!.addEventListener('click', launch);

let session: any;
w.voiceFixture = {
  async findProfile(saved: unknown) {
    (plugin as any).loadData = async () => saved;
    await plugin.loadSettings();
    return { model: plugin.settings.liveBackendModel, reasoning: plugin.settings.liveFindReasoning, version: plugin.settings.liveFindProfileVersion };
  },
  installTransport() {
    w.installSyntheticVoiceTransport();
    plugin.resolveVoiceApiKey = async () => 'fixture-key-never-sent';
  },
  configureFind(model: string, reasoning: 'high' | 'default') {
    plugin.settings.liveBackendModel = model;
    plugin.settings.liveFindReasoning = reasoning;
  },
  configureAnswer(model: string, reasoning: 'low' | 'default') {
    plugin.settings.liveAnswerBackendModel = model;
    plugin.settings.liveAnswerReasoning = reasoning;
  },
  answerTools: () => liveRequest('synthetic-sdp', 'synthetic-model', '{}', 'answer').session.delegation.responses.tools.map(tool => tool.name),
  async publishFixture(insufficient = false) {
    const panel = (plugin as any).desktopVoiceLeaf.view.panel;
    panel.setState('connected', 'Synthetic connection. No API used.');
    const path = 'A.md', quote = 'The workshop starts on March 4.';
    const port: VaultPort = {
      files: () => [{ path, size: quote.length }],
      read: async () => quote,
      process: async () => { throw Error('Unexpected write'); },
      create: async () => { throw Error('Unexpected write'); },
      exists: () => true,
      open: async () => { throw Error('Unexpected automatic open'); },
    };
    const tools = new VaultLiveTools(port, () => true, () => {}, () => {}, undefined, 'answer', answer => panel.renderGroundedAnswer(answer));
    if (!insufficient) await tools.execute('read_note', JSON.stringify({ path, offset: 0 }));
    await tools.execute('publish_answer', JSON.stringify(insufficient ? { answer: '', sources: [] } : {
      answer: 'The workshop starts on March 4.', sources: [{ path, offset: 0, quote }],
    }));
    if (insufficient) panel.setState('ended', 'Synthetic session ended.');
  },
  toggleFolderNavigator: (enabled: boolean) => { navigatorEnabled = enabled; },
  openFolderFile: (path: string) => openFolderFile?.(path),
  disableObjectiveManager: () => { objectiveManagerEnabled = false; },
  showResults(cardFixture = false) {
    const view = (plugin as any).desktopVoiceLeaf.view as any;
    if (!session || view.panel.session !== session) {
      session = { selectedNote: (path: string) => selectedPaths.push(path), end: () => ends++, dispose: () => disposes++ };
      view.panel.session = session;
    }
    view.panel.showResults({
      matches: (cardFixture ? [objectivePath, sameName] : ['A.md', 'B.md', 'Unsupported.bin']).map(path => ({ path, excerpt: 'Synthetic result', size: 24 })),
      next_offset: null, total_matches: 3, coverage: 'Synthetic local search results.',
    }, { query: 'demo', folder: '', mode: 'filenames', offset: 0 }, session, {});
  },
  hold: (path: string) => { hold = path; },
  release: () => release?.(),
  unplug: () => (plugin as any).desktopVoiceLeaf.view.shutdown(), // production unload's exact chat shutdown
  state: () => ({
    launches, right: right.shown?.path, rightTabs: right.leaves.map(l => ({ id: l.id, path: l.path, pinned: l.pinned })),
    requests, selectedPaths, folderRequests, inFlight, ends, disposes, popups: w.modals.length, notices: w.notices,
  }),
};
