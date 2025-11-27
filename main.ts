import { App, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { around } from 'monkey-around';

interface ReverseSortSettings {
	dailyFolderPath: string;
}

const DEFAULT_SETTINGS: ReverseSortSettings = {
	dailyFolderPath: ''
}

export default class ReverseSortPlugin extends Plugin {
	settings: ReverseSortSettings;
	private isReversing = false;

	async onload() {
		await this.loadSettings();
		this.app.workspace.onLayoutReady(() => this.patchFileExplorer());
		this.addSettingTab(new ReverseSortSettingTab(this.app, this));
	}

	patchFileExplorer() {
		const leaves = this.app.workspace.getLeavesOfType("file-explorer");
		if (leaves.length === 0) return;
		
		const fileExplorer = leaves[0].view;
		const plugin = this;
		
		this.register(
			around(fileExplorer, {
				sort(old) {
					return function() {
						if (plugin.isReversing) return;
						
						old.call(this);
						plugin.isReversing = true;
						
						plugin.reverseFoldersInPath(this.fileItems);
						
						setTimeout(() => plugin.isReversing = false, 50);
					}
				}
			})
		);
		
		setTimeout(() => fileExplorer.sort(), 100);
	}

	reverseFoldersInPath(fileItems: any) {
		if (!fileItems) return;
		
		Object.keys(fileItems).forEach(path => {
			if (!this.isTargetPath(path)) return;
			
			const folderItem = fileItems[path];
			if (!folderItem?.childrenEl) return;
			
			const children = Array.from(folderItem.childrenEl.children);
			const folders = children.filter(div => div.classList.contains('nav-folder'));
			const files = children.filter(div => div.classList.contains('nav-file'));
			
			if (folders.length === 0) return;
			
			folders.reverse();
			folders.forEach(div => folderItem.childrenEl.appendChild(div));
			files.forEach(div => folderItem.childrenEl.appendChild(div));
		});
	}

	isTargetPath(path: string): boolean {
		return path === this.settings.dailyFolderPath || 
		       path.startsWith(this.settings.dailyFolderPath + '/');
	}

	onunload() {}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}

class ReverseSortSettingTab extends PluginSettingTab {
	plugin: ReverseSortPlugin;

	constructor(app: App, plugin: ReverseSortPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;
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