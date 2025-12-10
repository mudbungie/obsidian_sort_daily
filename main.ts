import { App, Plugin, PluginSettingTab, Setting } from 'obsidian';

interface ReverseSortSettings {
    dailyFolderPath: string;
}

const DEFAULT_SETTINGS: ReverseSortSettings = {
    dailyFolderPath: ''
}

export default class ReverseSortPlugin extends Plugin {
    settings: ReverseSortSettings;
    private observers: MutationObserver[] = [];
    private processing = false;

    async onload() {
        await this.loadSettings();
        this.app.workspace.onLayoutReady(() => this.setupObservers());
        this.registerEvent(this.app.workspace.on('layout-change', () => this.setupObservers()));
        this.addSettingTab(new ReverseSortSettingTab(this.app, this));
    }

    setupObservers() {
        this.clearObservers();
        const leaves = this.app.workspace.getLeavesOfType('file-explorer');
        if (leaves.length === 0) return;

        const fileExplorer = leaves[0].view as any;
        if (!fileExplorer?.containerEl) return;

        const observer = new MutationObserver(() => {
            if (this.processing) return;
            this.processing = true;
            requestAnimationFrame(() => {
                this.sortAllTargetFolders(fileExplorer);
                this.processing = false;
            });
        });

        observer.observe(fileExplorer.containerEl, { childList: true, subtree: true });
        this.observers.push(observer);

        // Initial sort
        this.sortAllTargetFolders(fileExplorer);
    }

    sortAllTargetFolders(fileExplorer: any) {
        const fileItems = fileExplorer?.fileItems;
        if (!fileItems) return;

        Object.keys(fileItems).forEach(path => {
            if (!this.isTargetPath(path)) return;
            const folderItem = fileItems[path];
            if (folderItem?.childrenEl) {
                this.reverseSortElement(folderItem.childrenEl);
            }
        });
    }

    reverseSortElement(el: HTMLElement) {
        if (!el) return;

        const children = Array.from(el.children) as HTMLElement[];
        const folders = children.filter(div => div.classList.contains('nav-folder'));
        const files = children.filter(div => div.classList.contains('nav-file'));

        if (folders.length === 0) return;

        // Check if already reversed (compare first and last folder data-path)
        const firstPath = folders[0]?.querySelector('.nav-folder-title')?.getAttribute('data-path');
        const lastPath = folders[folders.length - 1]?.querySelector('.nav-folder-title')?.getAttribute('data-path');

        if (firstPath && lastPath && firstPath > lastPath) {
            return; // Already in descending order
        }

        folders.reverse();
        folders.forEach(div => el.appendChild(div));
        files.forEach(div => el.appendChild(div));
    }

    isTargetPath(path: string): boolean {
        return path === this.settings.dailyFolderPath ||
            path.startsWith(this.settings.dailyFolderPath + '/');
    }

    clearObservers() {
        this.observers.forEach(obs => obs.disconnect());
        this.observers = [];
    }

    onunload() {
        this.clearObservers();
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
        this.setupObservers();
    }
}

class ReverseSortSettingTab extends PluginSettingTab {
    plugin: ReverseSortPlugin;

    constructor(app: App, plugin: ReverseSortPlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        new Setting(containerEl)
            .setName('Daily Notes Folder')
            .setDesc('Path to folder with reverse-sorted subfolders (e.g., "daily")')
            .addText(text => text
                .setPlaceholder('daily')
                .setValue(this.plugin.settings.dailyFolderPath)
                .onChange(async (value) => {
                    this.plugin.settings.dailyFolderPath = value;
                    await this.plugin.saveSettings();
                }));
    }
}