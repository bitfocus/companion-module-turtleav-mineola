import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import { ChannelOption } from '../options.js'
import {
	createNameAction,
	getChannelIndex,
	logger,
	sendCommand,
	type ChannelOptions,
	type NameOptions,
} from './consts.js'

/**
 * Presets: the Mineolas have 5, the JEF 8. The values are the ids saved against every button using the action, so
 * they must never change.
 */
export enum ActionIdPreset {
	PresetName = 'presetName',
	PresetSave = 'presetSave',
	PresetClear = 'presetClear',
	PresetRecall = 'presetRecall',
}

export type ActionSchemaPreset = {
	[ActionIdPreset.PresetName]: { options: NameOptions }
	[ActionIdPreset.PresetSave]: { options: ChannelOptions }
	[ActionIdPreset.PresetClear]: { options: ChannelOptions }
	[ActionIdPreset.PresetRecall]: { options: ChannelOptions }
}

export function getPresetActions(self: ModuleInstance): CompanionActionDefinitions<ActionSchemaPreset> {
	return {
		[ActionIdPreset.PresetName]: createNameAction(
			self,
			'preset',
			'set_preset_name',
			self.mineola.presetCount,
			() => self.mineola.presets.name,
		),

		[ActionIdPreset.PresetSave]: {
			name: 'Preset - Save',
			options: [ChannelOption(self.mineola.presets.name, 'Preset')],
			callback: async (action, context) => {
				const preset = getChannelIndex(action.options, self.mineola.presetCount)
				await sendCommand(self, { comhead: 'set_save_preset', index: preset }, context.signal, () => {
					self.mineola.presetSave = preset
				})
			},
		},

		[ActionIdPreset.PresetClear]: {
			name: 'Preset - Clear',
			options: [ChannelOption(self.mineola.presets.name, 'Preset')],
			callback: async (action, context) => {
				const preset = getChannelIndex(action.options, self.mineola.presetCount)
				await sendCommand(self, { comhead: 'set_clear_preset', index: preset }, context.signal, () => {
					self.mineola.presetClear = preset
				})
			},
		},

		[ActionIdPreset.PresetRecall]: {
			name: 'Preset - Recall',
			options: [ChannelOption(self.mineola.presets.name, 'Preset')],
			callback: async (action, context) => {
				const preset = getChannelIndex(action.options, self.mineola.presetCount)
				await sendCommand(self, { comhead: 'set_recall_preset', index: preset }, context.signal, () => {
					logger.info(`Recalled preset ${preset}: ${self.mineola.presets.name[preset]}`)
				})
			},
		},
	}
}
