import { App, Plugin, PluginSettingTab, Setting, TFolder } from 'obsidian';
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
		
		this.app.workspace.onLayoutReady(() => {
			this.patchFileExplorer();
		});
		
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
						
						// Process all folders that are in or under the target path
						if (this.fileItems) {
							Object.keys(this.fileItems).forEach(path => {
								// Check if this path is the target folder or inside it
								const isTarget = path === plugin.settings.dailyFolderPath || 
								                 path.startsWith(plugin.settings.dailyFolderPath + '/');
								
								if (isTarget) {
									const folderItem = this.fileItems[path];
									
									if (folderItem && folderItem.childrenEl) {
										const childrenContainer = folderItem.childrenEl;
										const childDivs = Array.from(childrenContainer.children);
										
										const folderDivs = childDivs.filter(div => 
											div.classList.contains('nav-folder')
										);
										
										const fileDivs = childDivs.filter(div => 
											div.classList.contains('nav-file')
										);
										
										if (folderDivs.length > 0) {
											folderDivs.reverse();
											
											folderDivs.forEach(div => childrenContainer.appendChild(div));
											fileDivs.forEach(div => childrenContainer.appendChild(div));
										}
									}
								}
							});
						}
						
						setTimeout(() => {
							plugin.isReversing = false;
						}, 50);
					}
				}
			})
		);
		
		setTimeout(() => fileExplorer.sort(), 100);
	}

	onunload() {
	}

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